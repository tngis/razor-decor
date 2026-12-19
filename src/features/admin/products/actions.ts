"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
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

type Result<T = object> = ({ ok: true } & T) | { error: string };

const STAFF = ["operator", "super_admin"] as const;
const BUCKET = "product-images";
const idSchema = z.uuid();

/** Storefront pages that render products are ISR-cached, so refresh them all after catalog edits. */
function revalidateCatalog(productId?: string) {
  revalidatePath("/admin/products");
  if (productId) revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/category/[slug]", "page");
  revalidatePath("/products");
  revalidatePath("/search");
  revalidatePath("/");
}

function dbError(error: { code?: string; message: string }, fallback = "Хадгалахад алдаа гарлаа") {
  if (error.code === "23505") {
    if (error.message.includes("sku")) return "SKU өөр бараанд ашиглагдсан байна";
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

export async function saveProduct(input: ProductInput): Promise<Result<{ id: string }>> {
  await requireRole([...STAFF]);
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const p = parsed.data;
  const supabase = await createClient();

  let dup = supabase.from("products").select("id").eq("slug", p.slug);
  if (p.id) dup = dup.neq("id", p.id);
  const { data: clash } = await dup.maybeSingle();
  if (clash) return { error: "Ийм slug-тай бараа байна" };

  const html = sanitizeRichText(p.descriptionHtml);
  const row = {
    name: p.name,
    slug: p.slug,
    category_id: p.categoryId,
    kind: p.kind,
    short_description: p.shortDescription ?? null,
    description_html: html || null,
    specs: p.specs,
    customization: p.kind === "plate" ? p.customization : null,
    bundle_note: p.bundleNote ?? null,
    lead_time_days: p.leadTimeDays,
    is_returnable: p.isReturnable,
    is_active: p.isActive,
    is_featured: p.isFeatured,
  };

  const { data, error } = p.id
    ? await supabase.from("products").update(row).eq("id", p.id).select("id").single()
    : await supabase.from("products").insert(row).select("id").single();
  if (error || !data) return { error: error ? dbError(error) : "Бараа олдсонгүй" };
  revalidateCatalog(data.id);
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

export async function saveOptionsAndVariants(input: OptionsVariantsInput): Promise<Result<{ archived: number }>> {
  await requireRole([...STAFF]);
  const parsed = optionsVariantsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { productId, options, variants } = parsed.data;
  const supabase = await createClient();
  const db = createAdminClient();

  const { data: existing, error: exErr } = await supabase
    .from("product_variants")
    .select("id, sku, reserved")
    .eq("product_id", productId);
  if (exErr) return { error: dbError(exErr) };
  const byId = new Map((existing ?? []).map((v) => [v.id as string, v as { id: string; sku: string; reserved: number }]));

  for (const v of variants) {
    if (v.id && !byId.has(v.id)) return { error: "Variant олдсонгүй. Хуудсаа дахин ачаална уу." };
    const reserved = v.id ? byId.get(v.id)!.reserved : 0;
    if (v.stock < reserved) return { error: `${v.sku}: нөөц ${reserved} ширхэг захиалагдсанаас бага байж болохгүй` };
  }

  // Option axes: replace wholesale (variants keep their {name: value} map in jsonb).
  const { error: delOptErr } = await supabase.from("product_options").delete().eq("product_id", productId);
  if (delOptErr) return { error: dbError(delOptErr) };
  for (const [i, o] of options.entries()) {
    const { data: opt, error } = await supabase
      .from("product_options")
      .insert({ product_id: productId, name: o.name, type: o.type, position: i, help_text: o.helpText ?? null })
      .select("id")
      .single();
    if (error || !opt) return { error: error ? dbError(error) : "Сонголт хадгалагдсангүй" };
    const { error: valErr } = await supabase
      .from("product_option_values")
      .insert(o.values.map((v, j) => ({ option_id: opt.id, value: v.value, swatch: v.swatch ?? null, position: j })));
    if (valErr) return { error: dbError(valErr) };
  }

  // Removed variants: delete unless orders/reservations point at them, then archive instead.
  const keep = new Set(variants.map((v) => v.id).filter(Boolean));
  const removed = [...byId.keys()].filter((id) => !keep.has(id));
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
    // `reserved` is owned by the checkout/reservation RPCs and is never written here.
    const row = {
      sku: v.sku,
      options: v.options,
      price: v.price,
      compare_at_price: v.compareAtPrice,
      stock: v.stock,
      image_url: v.imageUrl,
      is_active: v.isActive,
    };
    const { error } = v.id
      ? await supabase.from("product_variants").update(row).eq("id", v.id).eq("product_id", productId)
      : await supabase.from("product_variants").insert({ ...row, product_id: productId });
    if (error) return { error: `${v.sku}: ${dbError(error)}` };
  }

  revalidateCatalog(productId);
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
  revalidateCatalog(productId);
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
// Tags
// ---------------------------------------------------------------------------

export async function setProductTags(productId: string, tagIds: string[]): Promise<Result> {
  await requireRole([...STAFF]);
  const parsed = z.object({ productId: z.uuid(), tagIds: z.array(z.uuid()).max(50) }).safeParse({ productId, tagIds });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error: delErr } = await supabase.from("product_tags").delete().eq("product_id", productId);
  if (delErr) return { error: dbError(delErr) };
  const ids = [...new Set(parsed.data.tagIds)];
  if (ids.length) {
    const { error } = await supabase.from("product_tags").insert(ids.map((tag_id) => ({ product_id: productId, tag_id })));
    if (error) return { error: dbError(error) };
  }
  revalidateCatalog(productId);
  return { ok: true };
}

export async function createTag(name: string): Promise<Result<{ tag: { id: string; name: string; slug: string } }>> {
  await requireRole([...STAFF]);
  const parsed = z.string().trim().min(1, "Шошгоны нэр хоосон").max(40).safeParse(name);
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
