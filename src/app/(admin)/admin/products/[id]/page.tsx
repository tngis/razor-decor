import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { EditProductForm } from "@/features/admin/products/edit-product-form";
import type { ProductDraft } from "@/features/admin/products/product-form";
import type { GalleryImage } from "@/features/admin/products/product-gallery";
import type { RowVariant } from "@/features/admin/products/stock";
import type { EditorOption } from "@/features/admin/products/variants";
import { BackLink } from "@/features/admin/ui/back-link";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { PageHeader } from "@/features/admin/ui/page-header";
import { isImageAiConfigured } from "@/lib/ai/openai-images";
import { createClient } from "@/lib/supabase/server";

type OptionRow = {
  name: string;
  type: EditorOption["type"];
  position: number;
  help_text: string | null;
  values: { value: string; swatch: string | null; position: number }[];
};

type VariantRow = {
  id: string;
  sku: string;
  options: Record<string, string> | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  reserved: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
};

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function generateMetadata({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  if (!isId(id)) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Бараа" };
}

export default async function AdminProductEditPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const supabase = await createClient();
  const [{ data: p }, { data: categories }, { data: tags }, { count: orderCount }] = await Promise.all([
    supabase
      .from("products")
      .select(
        `id, slug, name, category_id, kind, short_description, description_html, specs, customization, bundle_note,
         lead_time_days, is_returnable, is_active, is_featured,
         options:product_options(name, type, position, help_text, values:product_option_values(value, swatch, position)),
         variants:product_variants(id, sku, options, price, compare_at_price, stock, reserved, image_url, is_active, created_at),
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

  const options = [...(p.options as OptionRow[])].sort(byPosition);
  const variants = [...(p.variants as VariantRow[])].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.sku.localeCompare(b.sku));
  const images: GalleryImage[] = [...(p.images as { id: string; url: string; alt: string | null; color_value: string | null; position: number }[])]
    .sort(byPosition)
    .map((i) => ({ id: i.id, url: i.url, alt: i.alt ?? "", colorValue: i.color_value }));

  const initial: ProductDraft = {
    product: {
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
    },
    options: options.map((o) => ({
      name: o.name,
      type: o.type,
      helpText: o.help_text ?? "",
      values: [...o.values].sort(byPosition).map((v) => ({ value: v.value, swatch: v.swatch ?? "" })),
    })),
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      options: v.options ?? {},
      price: v.price,
      compareAtPrice: v.compare_at_price,
      stock: null,
      imageUrl: v.image_url,
      isActive: v.is_active,
    })),
    tagIds: (p.product_tags as { tag_id: string }[]).map((t) => t.tag_id),
  };
  const live: RowVariant[] = variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    label: variantLabel(v.options, options),
    options: v.options ?? {},
    price: v.price,
    compareAtPrice: v.compare_at_price,
    stock: v.stock,
    reserved: v.reserved,
    isActive: v.is_active,
  }));

  return (
    <div className="space-y-6">
      <BackLink href="/admin/products">Бараа</BackLink>
      <PageHeader
        title="Бараа засах"
        badge={<Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Идэвхтэй" : "Нуусан"}</Badge>}
        description={p.name}
        actions={
          p.is_active ? (
            <Button variant="secondary" size="sm" asChild>
              <a href={`/products/${p.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> Сайтад харах
              </a>
            </Button>
          ) : null
        }
      />
      <EditProductForm
        productId={p.id}
        initial={initial}
        live={live}
        images={images}
        categories={categories ?? []}
        tags={tags ?? []}
        orderCount={orderCount ?? 0}
        aiEnabled={isImageAiConfigured()}
      />
    </div>
  );
}
