import "server-only";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { likeTerm } from "@/features/admin/like-term";
import { createClient } from "@/lib/supabase/server";
import { available, productStock, type RowProduct, type StockState } from "./stock";

export const PRODUCTS_PER_PAGE = 20;

export type ProductListItem = RowProduct & {
  kind: string;
  image: string | null;
  category: string | null;
  /** Null until it has a variant to sell. */
  minPrice: number | null;
  soldCount: number;
  /** Units over all variants on sale; `state` is that of the scarcest one. */
  stock: number;
  reserved: number;
  state: StockState;
  selling: number;
  soldOut: number;
};

export type ProductFilters = {
  q: string;
  /** A category id, "none" or "". */
  category: string;
  status: "" | "active" | "hidden";
  /** «scarce»: low or sold out. */
  stock: "" | StockState | "scarce";
  featured: boolean;
  sort: "" | "name" | "price" | "stock" | "sold";
  dir: "asc" | "desc";
  /** 0-based. */
  page: number;
};

const SORTS = ["name", "price", "stock", "sold"] as const;

export function parseProductFilters(sp: Record<string, string | string[] | undefined>): ProductFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]) ?? "";
  const pick = <T extends string>(k: string, allowed: readonly T[]): T | "" => allowed.find((v) => v === one(k)) ?? "";
  const [key, dir] = one("sort").split("-");
  const category = one("category");
  return {
    q: one("q").trim().slice(0, 80),
    category: category === "none" || /^[0-9a-f-]{36}$/i.test(category) ? category : "",
    status: pick("status", ["active", "hidden"]),
    stock: pick("stock", ["ok", "low", "out", "scarce"]),
    featured: one("featured") === "1",
    sort: SORTS.find((s) => s === key) ?? "",
    dir: dir === "desc" ? "desc" : "asc",
    page: Math.max(0, (Number.parseInt(one("page"), 10) || 1) - 1),
  };
}

/** One page of products. Stock is counted from the variants, so filtering by it and sorting happen here rather than in SQL. */
export async function listAdminProducts(f: ProductFilters) {
  const db = await createClient();
  let query = db
    .from("products")
    .select(
      "id, slug, name, kind, is_active, is_featured, min_price, sold_count, category:categories(name), variants:product_variants(id, sku, options, price, compare_at_price, stock, reserved, is_active), product_options(name, position), images:product_images(url, position)",
    )
    .order("created_at", { ascending: false })
    .limit(1000);
  const term = likeTerm(f.q);
  if (term) query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%`);
  if (f.category === "none") query = query.is("category_id", null);
  else if (f.category) query = query.eq("category_id", f.category);
  if (f.status) query = query.eq("is_active", f.status === "active");
  if (f.featured) query = query.eq("is_featured", true);
  const { data, error } = await query;
  if (error) throw new Error(`products: ${error.message}`);

  const items = data.map((p): ProductListItem => {
    const order = [...p.product_options].sort((a, b) => a.position - b.position);
    const variants = p.variants
      .map((v) => ({
        id: v.id,
        sku: v.sku,
        label: variantLabel(v.options, order),
        options: (v.options ?? {}) as Record<string, string>,
        price: v.price,
        compareAtPrice: v.compare_at_price,
        stock: v.stock,
        reserved: v.reserved,
        isActive: v.is_active,
      }))
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.sku.localeCompare(b.sku));
    const selling = variants.filter((v) => v.isActive);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      kind: p.kind,
      isActive: p.is_active,
      isFeatured: p.is_featured,
      optionNames: order.map((o) => o.name),
      variants,
      image: [...p.images].sort((a, b) => a.position - b.position)[0]?.url ?? null,
      category: (p.category as unknown as { name: string } | null)?.name ?? null,
      minPrice: variants.length ? p.min_price : null,
      soldCount: p.sold_count,
      stock: selling.reduce((sum, v) => sum + v.stock, 0),
      reserved: selling.reduce((sum, v) => sum + v.reserved, 0),
      state: productStock(selling),
      selling: selling.length,
      soldOut: selling.filter((v) => available(v) <= 0).length,
    };
  });

  const matching = f.stock ? items.filter((p) => p.isActive && p.selling > 0 && (f.stock === "scarce" ? p.state !== "ok" : p.state === f.stock)) : items;
  if (f.sort) {
    const by = { name: (p: ProductListItem) => p.name, price: (p: ProductListItem) => p.minPrice ?? 0, stock: (p: ProductListItem) => p.stock - p.reserved, sold: (p: ProductListItem) => p.soldCount }[f.sort];
    const sign = f.dir === "desc" ? -1 : 1;
    matching.sort((a, b) => {
      const [x, y] = [by(a), by(b)];
      return sign * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "mn"));
    });
  }
  return { total: matching.length, rows: matching.slice(f.page * PRODUCTS_PER_PAGE, (f.page + 1) * PRODUCTS_PER_PAGE) };
}

/** Every product on sale with what is left of its scarcest variant, scarcest first. Null when it could not be read. */
export async function getScarcity() {
  const db = await createClient();
  const { data, error } = await db.from("product_variants").select("stock, reserved, product:products!inner(id, name, is_active)").eq("is_active", true).eq("products.is_active", true);
  if (error) {
    console.error("getScarcity", error);
    return null;
  }
  const lowest = new Map<string, { id: string; name: string; available: number }>();
  for (const v of data) {
    const { id, name } = v.product as unknown as { id: string; name: string };
    const left = available(v);
    if (left < (lowest.get(id)?.available ?? Infinity)) lowest.set(id, { id, name, available: left });
  }
  return [...lowest.values()].sort((a, b) => a.available - b.available || a.name.localeCompare(b.name, "mn"));
}
