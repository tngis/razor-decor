import type { Product } from "@/types/domain";

export const SORT_LABELS = {
  new: "Шинэ нь эхэндээ",
  popular: "Их зарагдсан",
  price_asc: "Үнэ: багаас их",
  price_desc: "Үнэ: ихээс бага",
} as const;

export type SortKey = keyof typeof SORT_LABELS;

export type CatalogView = { category?: string; sort: SortKey };

/** The products page with one category's tag chosen. */
export const categoryHref = (slug: string) => `/products?category=${encodeURIComponent(slug)}`;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseCatalogView(params: Record<string, string | string[] | undefined>): CatalogView {
  const sort = first(params.sort);
  return {
    category: first(params.category)?.trim() || undefined,
    sort: sort && Object.hasOwn(SORT_LABELS, sort) ? (sort as SortKey) : "new",
  };
}

type Sortable = Pick<Product, "category" | "createdAt" | "minPrice" | "soldCount">;

export function applyCatalogView<T extends Sortable>(products: T[], view: CatalogView): T[] {
  const by: Record<SortKey, (a: T, b: T) => number> = {
    new: (a, b) => b.createdAt.localeCompare(a.createdAt),
    price_asc: (a, b) => a.minPrice - b.minPrice,
    price_desc: (a, b) => b.minPrice - a.minPrice,
    popular: (a, b) => b.soldCount - a.soldCount,
  };
  return products.filter((p) => !view.category || p.category?.slug === view.category).sort(by[view.sort]);
}
