import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/misc";
import { ImagesEditor, type EditorImage } from "@/features/admin/products/images-editor";
import { ProductDangerZone } from "@/features/admin/products/product-danger-zone";
import { ProductForm, type ProductFormValues } from "@/features/admin/products/product-form";
import { TagsPicker } from "@/features/admin/products/tags-picker";
import { VariantsEditor, type EditorOption, type EditorVariant } from "@/features/admin/products/variants-editor";
import { createClient } from "@/lib/supabase/server";

type OptionRow = {
  id: string;
  name: string;
  type: EditorOption["type"];
  position: number;
  help_text: string | null;
  values: { id: string; value: string; swatch: string | null; position: number }[];
};

type VariantRow = {
  id: string;
  sku: string;
  options: Record<string, string>;
  price: number;
  compare_at_price: number | null;
  stock: number;
  reserved: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

const byPos = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export async function generateMetadata({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Бараа" };
}

export default async function AdminProductEditPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: p }, { data: categories }, { data: tags }, { count: orderCount }] = await Promise.all([
    supabase
      .from("products")
      .select(
        `id, slug, name, category_id, kind, short_description, description_html, specs, customization, bundle_note,
         lead_time_days, is_returnable, is_active, is_featured, min_price, updated_at,
         options:product_options(id, name, type, position, help_text, values:product_option_values(id, value, swatch, position)),
         variants:product_variants(id, sku, options, price, compare_at_price, stock, reserved, image_url, is_active, created_at, updated_at),
         images:product_images(id, url, alt, color_value, position),
         product_tags(tag_id)`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("tags").select("id, name").order("name"),
    supabase.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id),
  ]);
  if (!p) notFound();

  const options = ([...(p.options as OptionRow[])]).sort(byPos);
  const variants = ([...(p.variants as VariantRow[])]).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const images: EditorImage[] = ([...(p.images as { id: string; url: string; alt: string | null; color_value: string | null; position: number }[])])
    .sort(byPos)
    .map((i) => ({ id: i.id, url: i.url, alt: i.alt, colorValue: i.color_value }));

  const form: ProductFormValues = {
    id: p.id,
    name: p.name,
    slug: p.slug,
    categoryId: p.category_id,
    kind: p.kind,
    shortDescription: p.short_description ?? "",
    descriptionHtml: p.description_html ?? "",
    specs: Array.isArray(p.specs) ? p.specs : [],
    customization: p.customization,
    bundleNote: p.bundle_note ?? "",
    leadTimeDays: p.lead_time_days,
    isReturnable: p.is_returnable,
    isActive: p.is_active,
    isFeatured: p.is_featured,
  };
  const editorOptions: EditorOption[] = options.map((o) => ({
    name: o.name,
    type: o.type,
    helpText: o.help_text ?? "",
    values: [...o.values].sort(byPos).map((v) => ({ value: v.value, swatch: v.swatch ?? "" })),
  }));
  const editorVariants: EditorVariant[] = variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    options: v.options ?? {},
    price: v.price,
    compareAtPrice: v.compare_at_price,
    stock: v.stock,
    reserved: v.reserved,
    imageUrl: v.image_url,
    isActive: v.is_active,
  }));
  // Remount the editors whenever their server data changes so local state never holds stale ids.
  const variantsKey = [...options.map((o) => o.id), ...variants.map((v) => `${v.id}:${v.updated_at}`)].join("|");
  const colorValues = options.filter((o) => o.type === "color").flatMap((o) => o.values.map((v) => v.value));

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:underline">← Бараа</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{p.name}</h1>
        <Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Идэвхтэй" : "Нуусан"}</Badge>
        {p.is_active ? (
          <a href={`/products/${p.slug}`} target="_blank" rel="noreferrer" className="text-sm underline">Дэлгүүрт харах</a>
        ) : null}
      </div>

      <ProductForm key={p.updated_at} initial={form} categories={categories ?? []} />
      <VariantsEditor
        key={variantsKey}
        productId={p.id}
        productSlug={p.slug}
        initialOptions={editorOptions}
        initialVariants={editorVariants}
        images={images.map((i) => ({ url: i.url, alt: i.alt }))}
      />
      <ImagesEditor productId={p.id} productName={p.name} initialImages={images} colorValues={colorValues} />
      <TagsPicker
        productId={p.id}
        allTags={tags ?? []}
        initialSelected={(p.product_tags as { tag_id: string }[]).map((t) => t.tag_id)}
      />
      <ProductDangerZone productId={p.id} isActive={p.is_active} orderCount={orderCount ?? 0} />
    </div>
  );
}
