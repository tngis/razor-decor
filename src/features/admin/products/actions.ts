"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { stockErrorText } from "@/features/admin/catalog-ops/stock-error";
import { requireRole } from "@/lib/auth";
import { sanitizeRichText } from "@/lib/sanitize";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  firstIssue,
  imageUploadSchema,
  imagesUpdateSchema,
  optionsVariantsSchema,
  productSchema,
  slugify,
  type OptionsVariantsInput,
  type ProductInput,
} from "./schema";
import { AI_CANDIDATE_BUCKET, AI_CANDIDATE_RE, AI_MAX_VARIANTS, aiCandidatePrefix } from "./ai/presets";

type Result<T = object> = ({ ok: true } & T) | { error: string };

const STAFF = ["operator", "super_admin"] as const;
const BUCKET = "product-images";
const idSchema = z.guid();

/** Storefront pages that render products are ISR-cached, so refresh them all after catalog edits. */
function revalidateCatalog(productId?: string) {
  revalidatePath("/admin/products");
  if (productId) revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/products");
  revalidatePath("/search");
  revalidatePath("/");
}

function dbError(error: { code?: string; message: string }, fallback = "Хадгалахад алдаа гарлаа") {
  if (error.code === "23505") {
    if (error.message.includes("sku")) return "Ийм SKU аль хэдийн байна";
    if (error.message.includes("slug")) return "Ийм slug-тай бараа байна";
    return "Давхардсан утга байна";
  }
  if (error.message.includes("reserved_le_stock")) return "Нөөц захиалагдсан тооноос бага байж болохгүй";
  console.error(error);
  return fallback;
}

// ---------------------------------------------------------------------------
// Product
// ---------------------------------------------------------------------------

const productRow = (p: ProductInput) => ({
  name: p.name,
  slug: p.slug,
  category_id: p.categoryId,
  kind: p.kind,
  short_description: p.shortDescription || null,
  description_html: sanitizeRichText(p.descriptionHtml ?? "") || null,
  specs: p.specs,
  customization: p.kind === "plate" ? p.customization : null,
  bundle_note: p.bundleNote || null,
  lead_time_days: p.leadTimeDays,
  is_returnable: p.isReturnable,
  is_active: p.isActive,
  is_featured: p.isFeatured,
});

/** The columns the form changed. The others may have been changed by somebody else since it was opened, so they are not written back. */
function changedColumns<T extends object>(now: T, opened: T): Partial<T> {
  return Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(opened[k as keyof T]))) as Partial<T>;
}

/** Inserts the product with the id its pictures were uploaded under, or updates the one that was `opened`. */
async function writeProduct(p: z.output<typeof productSchema>, on: { newId: string } | { opened: ProductInput }): Promise<Result<{ id: string }>> {
  const supabase = await createClient();

  let dup = supabase.from("products").select("id").eq("slug", p.slug);
  if (p.id) dup = dup.neq("id", p.id);
  const { data: clash } = await dup.maybeSingle();
  if (clash) return { error: "Ийм slug-тай бараа байна" };

  const row = productRow(p);
  const changes = "opened" in on ? changedColumns(row, productRow(on.opened)) : null;
  if (p.id && changes && !Object.keys(changes).length) return { ok: true, id: p.id };
  const { data, error } =
    "opened" in on
      ? await supabase.from("products").update(changes!).eq("id", p.id!).select("id").maybeSingle()
      : await supabase.from("products").insert({ id: on.newId, ...row }).select("id").maybeSingle();
  if (error || !data) return { error: error ? dbError(error) : "Бараа олдсонгүй. Устгагдсан байж магадгүй." };
  return { ok: true, id: data.id };
}

export async function setProductActive(id: string, active: boolean): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу бараа" };
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ is_active: active }).eq("id", id);
  if (error) return { error: dbError(error) };
  revalidateCatalog(id);
  return { ok: true };
}

export async function setProductFeatured(id: string, featured: boolean): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу бараа" };
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ is_featured: featured }).eq("id", id);
  if (error) return { error: dbError(error) };
  revalidateCatalog(id);
  return { ok: true };
}

const variantPricesSchema = z.object({
  productId: idSchema,
  prices: z
    .array(
      z
        .object({
          id: idSchema,
          price: z.number().int("Үнэ бүхэл тоо байна").min(0, "Үнэ сөрөг байж болохгүй").max(1_000_000_000),
          compareAtPrice: z.number().int().min(0).max(1_000_000_000).nullable(),
        })
        .refine((v) => v.compareAtPrice == null || v.compareAtPrice > v.price, {
          message: "Хуучин үнэ одоогийн үнээс их байх ёстой",
        }),
    )
    .min(1, "Өөрчлөлт алга")
    .max(500),
});

/** Row «Үнэ засах»: only the variants whose price changed are sent. */
export async function updateVariantPrices(input: z.input<typeof variantPricesSchema>): Promise<Result> {
  await requireRole([...STAFF]);
  const parsed = variantPricesSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { productId, prices } = parsed.data;
  const supabase = await createClient();
  const results = await Promise.all(
    prices.map((p) =>
      supabase
        .from("product_variants")
        .update({ price: p.price, compare_at_price: p.compareAtPrice })
        .eq("id", p.id)
        .eq("product_id", productId)
        .select("id"),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: dbError(failed.error) };
  if (results.some((r) => !r.data?.length)) return { error: "Зарим хувилбар олдсонгүй. Хуудсыг шинэчилнэ үү." };
  revalidateCatalog(productId);
  return { ok: true };
}

/** Hard delete, allowed only while no order references the product (history must stay intact). */
export async function deleteProduct(id: string): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу бараа" };
  const db = createAdminClient();
  const { count } = await db.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
  if (count) return { error: `${count} захиалгад орсон тул устгах боломжгүй. Нуух (идэвхгүй болгох) боломжтой.` };
  const { data: images } = await db.from("product_images").select("url").eq("product_id", id);
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) return { error: dbError(error, "Устгахад алдаа гарлаа") };
  const paths = (images ?? []).map((i) => storagePath(i.url)).filter((x): x is string => !!x);
  if (paths.length) await db.storage.from(BUCKET).remove(paths);
  revalidateCatalog();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Options & variants
// ---------------------------------------------------------------------------

type OpenedCatalog = Pick<OptionsVariantsInput, "options" | "variants">;
type SaveFailed = { error: string; stockChanged?: boolean };

const optionRow = (o: OpenedCatalog["options"][number]) => ({
  name: o.name,
  type: o.type,
  help_text: o.helpText || null,
  values: o.values.map((v) => ({ value: v.value, swatch: v.swatch || null })),
});

/** `reserved` belongs to the checkout RPCs and the stock of an existing variant to admin_adjust_stock(). */
const variantRow = (v: OpenedCatalog["variants"][number]) => ({
  sku: v.sku,
  options: v.options,
  price: v.price,
  compare_at_price: v.compareAtPrice,
  image_url: v.imageUrl,
  is_active: v.isActive,
});

/** `opened`: as the form was opened with it, nothing for a new product. */
async function writeOptionsAndVariants(
  { productId, options, variants }: z.output<typeof optionsVariantsSchema>,
  opened: OpenedCatalog = { options: [], variants: [] },
): Promise<{ ok: true; archived: number } | SaveFailed> {
  const supabase = await createClient();
  const db = createAdminClient();

  const { data: existing, error: exErr } = await supabase
    .from("product_variants")
    .select("id, sku, stock")
    .eq("product_id", productId);
  if (exErr) return { error: dbError(exErr) };
  const byId = new Map((existing ?? []).map((v) => [v.id as string, v as { id: string; sku: string; stock: number }]));
  const openedIds = new Set(opened.variants.map((v) => v.id));
  const newOptions = JSON.stringify(options.map(optionRow)) !== JSON.stringify(opened.options.map(optionRow));

  if (variants.some((v) => v.id && !byId.has(v.id))) return { error: "Хувилбар олдсонгүй. Хуудсаа дахин ачаална уу." };
  // Added elsewhere since the form was opened: it must not be left with options that are gone, nor be added a second time.
  const stranger = [...byId.values()].find((v) => !openedIds.has(v.id) && (newOptions || variants.some((x) => !x.id && x.sku === v.sku)));
  if (stranger) return { error: `Энэ хооронд «${stranger.sku}» хувилбар нэмэгдсэн байна. Хуудсаа дахин ачаална уу.` };
  const newSkus = variants.filter((v) => !v.id || byId.get(v.id)!.sku !== v.sku).map((v) => v.sku);
  if (newSkus.length) {
    const { data: taken } = await supabase.from("product_variants").select("sku").neq("product_id", productId).in("sku", newSkus).limit(3);
    if (taken?.length) return { error: `${taken.map((t) => t.sku).join(", ")}: SKU өөр бараанд ашиглагдсан байна` };
  }

  // First, because it is what may fail: a sale since the number was typed must not be overwritten.
  const stockOf = (v: { id?: string }) => byId.get(v.id!)!.stock;
  const recounted = variants.filter((v) => v.id && v.stock !== null && v.stock !== stockOf(v));
  const moved = recounted.filter((v) => v.expectedStock !== undefined && v.expectedStock !== stockOf(v));
  if (moved.length) {
    return { error: `Үлдэгдэл энэ хооронд өөрчлөгдсөн: ${moved.map((v) => `${v.sku} одоо ${stockOf(v)}`).join(", ")}. Тоогоо шалгаад дахин хадгална уу.`, stockChanged: true };
  }
  for (const v of recounted) {
    const { error } = await supabase.rpc("admin_adjust_stock", {
      p_variant_id: v.id,
      p_mode: "set",
      p_value: v.stock,
      p_note: "Барааны хуудаснаас засав",
      p_expected_stock: stockOf(v),
    });
    if (error) return { error: `${v.sku}: ${stockErrorText(error.message)}`, stockChanged: error.message.startsWith("STOCK_CHANGED") };
  }

  // Option axes: replace wholesale (variants keep their {name: value} map in jsonb).
  if (newOptions) {
    const { error: delOptErr } = await supabase.from("product_options").delete().eq("product_id", productId);
    if (delOptErr) return { error: dbError(delOptErr) };
    for (const [i, { values, ...o }] of options.map(optionRow).entries()) {
      const { data: opt, error } = await supabase
        .from("product_options")
        .insert({ product_id: productId, position: i, ...o })
        .select("id")
        .single();
      if (error || !opt) return { error: error ? dbError(error) : "Сонголт хадгалагдсангүй" };
      const { error: valErr } = await supabase.from("product_option_values").insert(values.map((v, j) => ({ option_id: opt.id, position: j, ...v })));
      if (valErr) return { error: dbError(valErr) };
    }
  }

  // Variants removed in the form: delete unless orders/reservations point at them, then archive instead.
  const keep = new Set(variants.map((v) => v.id));
  const removed = [...byId.keys()].filter((id) => openedIds.has(id) && !keep.has(id));
  let archived = 0;
  if (removed.length) {
    const [{ data: used }, { data: held }] = await Promise.all([
      db.from("order_items").select("variant_id").in("variant_id", removed),
      db.from("inventory_reservations").select("variant_id").in("variant_id", removed).eq("status", "active"),
    ]);
    const referenced = new Set([...(used ?? []), ...(held ?? [])].map((r) => r.variant_id as string));
    const toDelete = removed.filter((id) => !referenced.has(id));
    const toArchive = removed.filter((id) => referenced.has(id));
    if (toDelete.length) {
      const { error } = await supabase.from("product_variants").delete().in("id", toDelete);
      if (error) return { error: dbError(error) };
    }
    if (toArchive.length) {
      const { error } = await supabase.from("product_variants").update({ is_active: false }).in("id", toArchive);
      if (error) return { error: dbError(error) };
      archived = toArchive.length;
    }
  }

  for (const v of variants) {
    if (!v.id) continue;
    const before = opened.variants.find((o) => o.id === v.id);
    const changes = before ? changedColumns(variantRow(v), variantRow(before)) : variantRow(v);
    if (!Object.keys(changes).length) continue;
    const { error } = await supabase.from("product_variants").update(changes).eq("id", v.id).eq("product_id", productId);
    if (error) return { error: `${v.sku}: ${dbError(error)}` };
  }
  // All or none, and last: saving again after an error cannot add them twice.
  const added = variants.filter((v) => !v.id).map((v) => ({ ...variantRow(v), stock: v.stock ?? 0, product_id: productId }));
  if (added.length) {
    const { error } = await supabase.from("product_variants").insert(added);
    if (error) return { error: dbError(error) };
  }

  return { ok: true, archived };
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

function storagePath(url: string): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}

/** Issues a one-time signed upload URL into the public product-images bucket. */
export async function createImageUpload(input: z.input<typeof imageUploadSchema>): Promise<Result<{ path: string; token: string }>> {
  await requireRole([...STAFF]);
  const parsed = imageUploadSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { productId, name } = parsed.data;
  const ext = name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `products/${productId}/${randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "Зураг хуулах боломжгүй байна" };
  return { ok: true, path: data.path, token: data.token };
}

export async function addProductImage(productId: string, path: string, alt: string | null): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(productId).success || !path.startsWith(`products/${productId}/`) || path.includes("..")) {
    return { error: "Буруу зураг" };
  }
  const r = await insertProductImage(productId, path, alt);
  if ("error" in r) return r;
  revalidateCatalog(productId);
  return { ok: true };
}

/** Appends a product_images row (last position) for an object already in the product-images bucket. */
async function insertProductImage(productId: string, path: string, alt: string | null): Promise<Result> {
  const supabase = await createClient();
  const db = createAdminClient();
  const { data: url } = db.storage.from(BUCKET).getPublicUrl(path);
  const { data: last } = await supabase
    .from("product_images")
    .select("position")
    .eq("product_id", productId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    url: url.publicUrl,
    alt: alt?.trim().slice(0, 200) || null,
    position: (last?.position ?? -1) + 1,
  });
  if (error) return { error: dbError(error) };
  return { ok: true };
}

/** Saves order (array order = position), alt text and color binding for all images at once. */
export async function updateProductImages(input: z.input<typeof imagesUpdateSchema>): Promise<Result> {
  await requireRole([...STAFF]);
  const parsed = imagesUpdateSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { productId, images } = parsed.data;
  const supabase = await createClient();
  for (const [i, img] of images.entries()) {
    const { error } = await supabase
      .from("product_images")
      .update({ position: i, alt: img.alt ?? null, color_value: img.colorValue ?? null })
      .eq("id", img.id)
      .eq("product_id", productId);
    if (error) return { error: dbError(error) };
  }
  revalidateCatalog(productId);
  return { ok: true };
}

export async function deleteProductImage(productId: string, imageId: string): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(productId).success || !idSchema.safeParse(imageId).success) return { error: "Буруу зураг" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId)
    .eq("product_id", productId)
    .select("url")
    .maybeSingle();
  if (error) return { error: dbError(error, "Устгахад алдаа гарлаа") };
  const path = data ? storagePath(data.url) : null;
  if (path) {
    // Only drop the file when no other row (e.g. a variant) still points at it.
    const { count } = await supabase.from("product_variants").select("id", { count: "exact", head: true }).eq("image_url", data!.url);
    if (!count) await createAdminClient().storage.from(BUCKET).remove([path]);
  }
  revalidateCatalog(productId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// AI images (generation itself runs in /api/admin/ai/product-images)
// ---------------------------------------------------------------------------

const aiPathsSchema = z.object({
  productId: z.guid(),
  paths: z.array(z.string().regex(AI_CANDIDATE_RE, "Буруу зураг")).min(1).max(AI_MAX_VARIANTS * 4),
});

/** Copies the picked AI candidates into product-images as products/<id>/ai-<uuid>.<ext> and attaches them. */
export async function saveAiImages(input: {
  productId: string;
  paths: string[];
  alt?: string;
  /** New-product form: copy into products/<draftId>/ and hand the paths back; rows are written on create. */
  draft?: boolean;
}): Promise<Result<{ saved: number; images: { path: string; url: string }[] }>> {
  await requireRole([...STAFF]);
  const parsed = aiPathsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { productId, paths } = parsed.data;
  if (paths.some((p) => !p.startsWith(aiCandidatePrefix(productId)))) return { error: "Буруу зураг" };
  const db = createAdminClient();
  let saved = 0;
  const images: { path: string; url: string }[] = [];
  for (const path of paths) {
    const { data: blob, error: dlErr } = await db.storage.from(AI_CANDIDATE_BUCKET).download(path);
    if (dlErr || !blob) return { error: saved ? `${saved} зураг хадгалагдсан, бусдын хугацаа дууссан байна` : "Зургийн хугацаа дууссан. Дахин үүсгэнэ үү." };
    const ext = path.split(".").pop()!;
    const dest = `products/${productId}/ai-${randomUUID()}.${ext}`;
    const contentType = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
    const { error: upErr } = await db.storage.from(BUCKET).upload(dest, blob, { contentType });
    if (upErr) {
      console.error(upErr);
      return { error: "Зургийг хадгалж чадсангүй" };
    }
    if (!input.draft) {
      const r = await insertProductImage(productId, dest, input.alt ?? null);
      if ("error" in r) {
        await db.storage.from(BUCKET).remove([dest]);
        return r;
      }
    }
    await db.storage.from(AI_CANDIDATE_BUCKET).remove([path]);
    images.push({ path: dest, url: db.storage.from(BUCKET).getPublicUrl(dest).data.publicUrl });
    saved++;
  }
  if (!input.draft) revalidateCatalog(productId);
  return { ok: true, saved, images };
}

/** Deletes AI candidates staff did not want (stale ones are also swept on the next generation). */
export async function discardAiImages(input: { productId: string; paths: string[] }): Promise<Result> {
  await requireRole([...STAFF]);
  const parsed = aiPathsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { productId, paths } = parsed.data;
  if (paths.some((p) => !p.startsWith(aiCandidatePrefix(productId)))) return { error: "Буруу зураг" };
  await createAdminClient().storage.from(AI_CANDIDATE_BUCKET).remove(paths);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

async function writeTags(productId: string, tagIds: string[]): Promise<Result> {
  const supabase = await createClient();
  const { error: delErr } = await supabase.from("product_tags").delete().eq("product_id", productId);
  if (delErr) return { error: dbError(delErr) };
  const ids = [...new Set(tagIds)];
  if (ids.length) {
    const { error } = await supabase.from("product_tags").insert(ids.map((tag_id) => ({ product_id: productId, tag_id })));
    if (error) return { error: dbError(error) };
  }
  return { ok: true };
}

export async function createTag(name: string): Promise<Result<{ tag: { id: string; name: string; slug: string } }>> {
  await requireRole([...STAFF]);
  const parsed = z.string().trim().min(1, "Шошгоны нэр хоосон").max(40, "Шошгоны нэр 40 тэмдэгтээс ихгүй байна").safeParse(name);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const slug = slugify(parsed.data) || `tag-${randomUUID().slice(0, 8)}`;
  const supabase = await createClient();
  const { data: found } = await supabase.from("tags").select("id, name, slug").eq("slug", slug).maybeSingle();
  if (found) return { ok: true, tag: found };
  const { data, error } = await supabase.from("tags").insert({ name: parsed.data, slug }).select("id, name, slug").single();
  if (error || !data) return { error: error ? dbError(error) : "Шошго үүссэнгүй" };
  revalidatePath("/admin/tags");
  return { ok: true, tag: data };
}

// ---------------------------------------------------------------------------
// The product form: everything in it is saved together (pictures of an existing
// product excepted, those are saved as they change)
// ---------------------------------------------------------------------------

const tagIdsSchema = z.array(z.guid("Шошго олдсонгүй")).max(50, "Шошго 50-иас ихгүй байна");

export type SaveProductFullInput = {
  productId: string;
  /** Each is left out when nothing in it changed. */
  product?: ProductInput;
  catalog?: OpenedCatalog;
  tagIds?: string[];
  /** What the form was opened with. Only what differs from it is written. */
  opened: { product: ProductInput; catalog: OpenedCatalog };
};

/** Saves the edit form. All of it is checked before the first write, and saving again after an error is harmless. */
export async function saveProductFull(input: SaveProductFullInput): Promise<{ ok: true; archived: number } | SaveFailed> {
  await requireRole([...STAFF]);
  const { productId: id, opened } = input;
  if (!idSchema.safeParse(id).success) return { error: "Буруу бараа" };
  const product = input.product ? productSchema.safeParse({ ...input.product, id }) : null;
  if (product && !product.success) return { error: firstIssue(product.error) };
  const catalog = input.catalog ? optionsVariantsSchema.safeParse({ productId: id, ...input.catalog }) : null;
  if (catalog && !catalog.success) return { error: firstIssue(catalog.error) };
  const tagIds = tagIdsSchema.optional().safeParse(input.tagIds);
  if (!tagIds.success) return { error: firstIssue(tagIds.error) };

  const saved = product ? await writeProduct(product.data, { opened: opened.product }) : null;
  if (saved && "error" in saved) return saved;
  const tagged = tagIds.data ? await writeTags(id, tagIds.data) : null;
  const variants = tagged && "error" in tagged ? tagged : catalog ? await writeOptionsAndVariants(catalog.data, opened.catalog) : { ok: true as const, archived: 0 };
  revalidateCatalog(id);
  return variants;
}

const draftPathOk = (draftId: string, path: string) =>
  path.startsWith(`products/${draftId}/`) && !path.includes("..") && /^[\w./-]+$/.test(path);

/** Removes an image uploaded to the new-product form before the product was created. */
export async function discardDraftImage(draftId: string, path: string): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(draftId).success || !draftPathOk(draftId, path)) return { error: "Буруу зураг" };
  const supabase = await createClient();
  const { data: exists } = await supabase.from("products").select("id").eq("id", draftId).maybeSingle();
  if (exists) return { error: "Бараа аль хэдийн үүссэн байна" };
  await createAdminClient().storage.from(BUCKET).remove([path]);
  return { ok: true };
}

const createFullSchema = z.object({
  draftId: z.guid(),
  product: productSchema,
  options: z.unknown(),
  variants: z.unknown(),
  images: z
    .array(z.object({ path: z.string().min(1).max(300), alt: z.string().max(200, "Зургийн тайлбар 200 тэмдэгтээс ихгүй байна").nullable(), colorValue: z.string().max(60).nullable() }))
    .max(60, "Зураг 60-аас ихгүй байна"),
  tagIds: tagIdsSchema,
});

export type CreateProductFullInput = {
  draftId: string;
  product: ProductInput;
  options: OptionsVariantsInput["options"];
  variants: OptionsVariantsInput["variants"];
  images: { path: string; alt: string | null; colorValue: string | null }[];
  tagIds: string[];
};

/**
 * Creates the product with everything the form holds. Images were uploaded beforehand to
 * products/<draftId>/, so the product is inserted with that id. If any later step fails the
 * product row is deleted again (cascades), leaving the uploads in place for a retry.
 */
export async function createProductFull(input: CreateProductFullInput): Promise<Result<{ id: string }>> {
  await requireRole([...STAFF]);
  const parsed = createFullSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { draftId, product, images, tagIds } = parsed.data;
  if (product.id) return { error: "Буруу хүсэлт" };
  const ov = optionsVariantsSchema.safeParse({ productId: draftId, options: input.options, variants: input.variants });
  if (!ov.success) return { error: firstIssue(ov.error) };
  if (ov.data.variants.some((v) => v.id)) return { error: "Буруу хүсэлт" };
  if (images.some((img) => !draftPathOk(draftId, img.path))) return { error: "Буруу зураг" };
  if (product.isActive && !ov.data.variants.some((v) => v.isActive)) {
    return { error: "Идэвхтэй бараанд дор хаяж нэг «Зарна» тэмдэгтэй хувилбар хэрэгтэй" };
  }

  const created = await writeProduct(product, { newId: draftId });
  if ("error" in created) return created;

  const supabase = await createClient();
  const rollback = async (error: string): Promise<Result<{ id: string }>> => {
    await supabase.from("products").delete().eq("id", draftId);
    return { error };
  };

  const variantsResult = await writeOptionsAndVariants(ov.data);
  if ("error" in variantsResult) return rollback(variantsResult.error);

  if (images.length) {
    const db = createAdminClient();
    const { error } = await supabase.from("product_images").insert(
      images.map((img, i) => ({
        product_id: draftId,
        url: db.storage.from(BUCKET).getPublicUrl(img.path).data.publicUrl,
        alt: img.alt?.trim() || null,
        color_value: img.colorValue?.trim() || null,
        position: i,
      })),
    );
    if (error) return rollback(dbError(error));
  }

  if (tagIds.length) {
    const r = await writeTags(draftId, tagIds);
    if ("error" in r) return rollback(r.error);
  }

  revalidateCatalog(draftId);
  return { ok: true, id: draftId };
}
