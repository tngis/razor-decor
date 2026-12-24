import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import type { Category, Product, Review } from "@/types/domain";
import { attachSales } from "@/features/sale-events/queries";
import { DEFAULT_HOME_SECTIONS, parseHomeSections, type HomeSection } from "@/features/admin/content/home-sections";
import type { HeroSlideView } from "@/features/admin/content/hero-cards";
import { demoCategories, demoProducts } from "./demo-data";

const PRODUCT_SELECT = `
  id, slug, name, kind, short_description, description_html, specs, bundle_note,
  lead_time_days, is_returnable, is_featured, min_price, rating_avg, rating_count,
  sold_count, created_at, customization,
  category:categories(slug, name),
  options:product_options(name, type, position, help_text,
    values:product_option_values(value, swatch, position)),
  variants:product_variants(id, sku, options, price, compare_at_price, stock, reserved, image_url, is_active),
  images:product_images(url, alt, color_value, position)
`;

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  kind: Product["kind"];
  short_description: string | null;
  description_html: string | null;
  specs: Product["specs"] | null;
  bundle_note: string | null;
  lead_time_days: number | null;
  is_returnable: boolean;
  is_featured: boolean;
  min_price: number;
  rating_avg: number | string;
  rating_count: number;
  sold_count: number;
  created_at: string;
  customization: Product["customization"];
  category: { slug: string; name: string } | null;
  options: {
    name: string;
    type: Product["options"][number]["type"];
    position: number;
    help_text: string | null;
    values: { value: string; swatch: string | null; position: number }[];
  }[];
  variants: {
    id: string;
    sku: string;
    options: Record<string, string>;
    price: number;
    compare_at_price: number | null;
    stock: number;
    reserved: number;
    image_url: string | null;
    is_active: boolean;
  }[];
  images: { url: string; alt: string | null; color_value: string | null; position: number }[];
};

const byPos = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export function mapProduct(r: ProductRow): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    kind: r.kind,
    category: r.category,
    shortDescription: r.short_description,
    descriptionHtml: r.description_html,
    specs: r.specs ?? [],
    bundleNote: r.bundle_note,
    leadTimeDays: r.lead_time_days,
    isReturnable: r.is_returnable,
    isFeatured: r.is_featured,
    minPrice: r.min_price,
    ratingAvg: Number(r.rating_avg),
    ratingCount: r.rating_count,
    soldCount: r.sold_count,
    createdAt: r.created_at,
    customization: r.customization,
    options: [...r.options].sort(byPos).map((o) => ({
      name: o.name,
      type: o.type,
      helpText: o.help_text,
      values: [...o.values].sort(byPos).map((v) => ({ value: v.value, swatch: v.swatch })),
    })),
    variants: r.variants
      .filter((v) => v.is_active)
      .map((v) => ({
        id: v.id,
        sku: v.sku,
        options: v.options,
        price: v.price,
        compareAtPrice: v.compare_at_price,
        available: Math.max(0, v.stock - v.reserved),
        imageUrl: v.image_url,
      })),
    images: [...r.images].sort(byPos).map((i) => ({ url: i.url, alt: i.alt, colorValue: i.color_value })),
  };
}

/** Pictures shipped with the site (public/categories), used until the category row has its own. */
const CATEGORY_IMAGES: Record<string, string> = { car: "/categories/car.webp", home: "/categories/home.webp", outdoor: "/categories/outdoor.webp" };

export const getCategories = cache(async (): Promise<Category[]> => {
  if (!isSupabaseConfigured) return demoCategories.map((c) => ({ ...c, imageUrl: CATEGORY_IMAGES[c.slug] ?? null }));
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, slug, name, description, image_url")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  return data.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    imageUrl: c.image_url ?? CATEGORY_IMAGES[c.slug] ?? null,
  }));
});

/**
 * The whole active catalog. The shop has tens of products, so filtering and
 * search happen in memory; move to SQL/RPC filtering when it grows past a few hundred.
 */
export const getAllProducts = cache(async (): Promise<Product[]> => {
  if (!isSupabaseConfigured) return demoProducts;
  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  // Live sale info (flag `sale_events`) is attached to variants as `variant.sale`.
  return attachSales((data as unknown as ProductRow[]).map(mapProduct));
});

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  if (!isSupabaseConfigured) return demoProducts.find((p) => p.slug === slug) ?? null;
  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [product] = await attachSales([mapProduct(data as unknown as ProductRow)]);
  return product;
});

export async function getFeaturedProducts(limit = 8) {
  const all = await getAllProducts();
  const featured = all.filter((p) => p.isFeatured);
  return (featured.length ? featured : all).slice(0, limit);
}

export async function getRelatedProducts(product: Product, limit = 4) {
  const all = await getAllProducts();
  return all
    .filter((p) => p.id !== product.id && p.category?.slug === product.category?.slug)
    .concat(all.filter((p) => p.id !== product.id && p.category?.slug !== product.category?.slug))
    .slice(0, limit);
}

export async function getProductReviews(productId: string, limit = 10): Promise<Review[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await createPublicClient()
    .from("reviews")
    .select("id, author_name, rating, body, images, created_at")
    .eq("product_id", productId)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    authorName: r.author_name,
    rating: r.rating,
    body: r.body,
    images: r.images ?? [],
    createdAt: r.created_at,
  }));
}

/* ------------------------------------------------------------------ */
/* Home page content (hero slides, block layout)                        */
/* ------------------------------------------------------------------ */

/** Active, in-window hero slides ordered by position. RLS applies the same window for anon reads. */
export const getHeroSlides = cache(async (): Promise<HeroSlideView[]> => {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await createPublicClient()
    .from("hero_slides")
    .select("id, title, subtitle, image_url, cta_label, cta_href, position, starts_at, ends_at")
    .eq("is_active", true)
    .order("position")
    .order("id");
  if (error) {
    console.error(error);
    return [];
  }
  const now = Date.now();
  return data
    .filter((s) => (!s.starts_at || new Date(s.starts_at).getTime() <= now) && (!s.ends_at || new Date(s.ends_at).getTime() > now))
    .map((s) => ({
      id: s.id,
      title: s.title,
      subtitle: s.subtitle,
      imageUrl: s.image_url,
      ctaLabel: s.cta_label,
      ctaHref: s.cta_href,
    }));
});

/** Home page block layout from settings.home_sections (default layout when unset/invalid). */
export const getHomeSections = cache(async (): Promise<HomeSection[]> => {
  if (!isSupabaseConfigured) return DEFAULT_HOME_SECTIONS;
  const { data } = await createPublicClient().from("settings").select("value").eq("key", "home_sections").maybeSingle();
  return data ? parseHomeSections(data.value) : DEFAULT_HOME_SECTIONS;
});

export async function getNewArrivals(limit = 8) {
  const all = await getAllProducts();
  return [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export async function getBestSellers(limit = 8) {
  const all = await getAllProducts();
  return [...all].sort((a, b) => b.soldCount - a.soldCount).slice(0, limit);
}

export async function getCategoryProducts(categorySlug: string, limit = 8) {
  const all = await getAllProducts();
  return all.filter((p) => p.category?.slug === categorySlug).slice(0, limit);
}
