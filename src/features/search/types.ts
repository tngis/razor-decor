/** Kinds of results in the site-wide search, in display order. */
export const SEARCH_KINDS = ["product", "category", "post"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export const SEARCH_KIND_LABEL: Record<SearchKind, string> = {
  product: "Бүтээгдэхүүн",
  category: "Ангилал",
  post: "Нийтлэл",
};

export type SearchHit = {
  kind: SearchKind;
  id: string;
  href: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  /** Products: lowest price, live sale included. */
  price: number | null;
  /** Products: variants differ in price, so it reads "…-с". */
  priceFrom: boolean;
  soldOut: boolean;
  /** Categories: number of products. */
  itemCount: number | null;
};

export type SearchResults = Record<SearchKind, SearchHit[]>;

export type SearchResponse = {
  results: SearchResults;
  /** All matching products, not just the ones listed. */
  productTotal: number;
  /** Nothing matched exactly; the products are close guesses. */
  approximate: boolean;
};

export const EMPTY_SEARCH: SearchResponse = {
  results: { product: [], category: [], post: [] },
  productTotal: 0,
  approximate: false,
};
