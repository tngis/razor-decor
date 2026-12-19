import type { Product } from "@/types/domain";

export type SortKey = "new" | "price_asc" | "price_desc" | "popular";

export type CatalogFilters = {
  category?: string;
  q?: string;
  color?: string[];
  material?: string[];
  size?: string[];
  minPrice?: number;
  maxPrice?: number;
  sort?: SortKey;
};

const SORTS: SortKey[] = ["new", "price_asc", "price_desc", "popular"];

type Params = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? v.split(",") : []).map((s) => s.trim()).filter(Boolean);

const num = (v: string | string[] | undefined) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function parseFilters(params: Params): CatalogFilters {
  const sort = (Array.isArray(params.sort) ? params.sort[0] : params.sort) as SortKey | undefined;
  const q = Array.isArray(params.q) ? params.q[0] : params.q;
  return {
    q: q?.trim() || undefined,
    color: list(params.color),
    material: list(params.material),
    size: list(params.size),
    minPrice: num(params.min),
    maxPrice: num(params.max),
    sort: sort && SORTS.includes(sort) ? sort : "new",
  };
}

/** Values offered for each option type across the given products (for filter UI). */
export function facetValues(products: Product[]) {
  const facets = { color: new Map<string, string | null>(), material: new Set<string>(), size: new Set<string>() };
  for (const p of products)
    for (const o of p.options) {
      if (o.type === "color") o.values.forEach((v) => facets.color.set(v.value, v.swatch));
      if (o.type === "material") o.values.forEach((v) => facets.material.add(v.value));
      if (o.type === "size") o.values.forEach((v) => facets.size.add(v.value));
    }
  return {
    color: [...facets.color].map(([value, swatch]) => ({ value, swatch })),
    material: [...facets.material],
    size: [...facets.size],
  };
}

function hasValue(p: Product, type: "color" | "material" | "size", wanted: string[] | undefined) {
  if (!wanted?.length) return true;
  return p.options.some((o) => o.type === type && o.values.some((v) => wanted.includes(v.value)));
}

export function applyFilters(products: Product[], f: CatalogFilters): Product[] {
  const out = products.filter(
    (p) =>
      (!f.category || p.category?.slug === f.category) &&
      hasValue(p, "color", f.color) &&
      hasValue(p, "material", f.material) &&
      hasValue(p, "size", f.size) &&
      (f.minPrice === undefined || p.minPrice >= f.minPrice) &&
      (f.maxPrice === undefined || p.minPrice <= f.maxPrice),
  );
  const by: Record<SortKey, (a: Product, b: Product) => number> = {
    new: (a, b) => b.createdAt.localeCompare(a.createdAt),
    price_asc: (a, b) => a.minPrice - b.minPrice,
    price_desc: (a, b) => b.minPrice - a.minPrice,
    popular: (a, b) => b.soldCount - a.soldCount,
  };
  return out.sort(by[f.sort ?? "new"]);
}
