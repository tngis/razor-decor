import "server-only";
import { getPublishedPosts, isBlogEnabled } from "@/features/blog/queries";
import { categoryHref } from "@/features/catalog/filter";
import { getAllProducts, getCategories } from "@/features/catalog/queries";
import { isSoldOut, searchProducts } from "@/features/catalog/search";
import { productSale } from "@/features/sale-events/types";
import { isSearchable, scoreSearch } from "@/lib/search";
import type { Product } from "@/types/domain";
import { EMPTY_SEARCH, type SearchHit, type SearchResponse } from "./types";

const PRODUCT_LIMIT = 8;
const OTHER_LIMIT = 4;

const BASE = { subtitle: null, imageUrl: null, price: null, priceFrom: false, soldOut: false, itemCount: null };

function productHit(p: Product): SearchHit {
  const sale = productSale(p);
  return {
    ...BASE,
    kind: "product",
    id: p.id,
    href: `/products/${p.slug}`,
    title: p.name,
    subtitle: p.category?.name ?? null,
    imageUrl: p.images[0]?.url ?? null,
    price: sale ? sale.minPrice : p.minPrice,
    priceFrom: sale ? sale.hasRange : new Set(p.variants.map((v) => v.price)).size > 1,
    soldOut: isSoldOut(p),
  };
}

/** The best `OTHER_LIMIT` of `rows`, most relevant first. */
function rank<T>(rows: T[], score: (row: T) => number): T[] {
  return rows
    .map((row) => ({ row, score: score(row) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, OTHER_LIMIT)
    .map((r) => r.row);
}

/**
 * Products, categories and blog posts in one lookup. Vonscent does this in
 * Postgres; this catalog has tens of rows, so it is matched in memory (see
 * getAllProducts). Posts: the newest page only, and only while the blog is on.
 */
export async function globalSearch(query: string): Promise<SearchResponse> {
  if (!isSearchable(query)) return EMPTY_SEARCH;
  const [products, categories, posts] = await Promise.all([
    getAllProducts(),
    getCategories(),
    isBlogEnabled().then(async (on) => (on ? (await getPublishedPosts(1)).posts : [])),
  ]);
  const found = searchProducts(products, query);
  return {
    productTotal: found.products.length,
    approximate: found.approximate,
    results: {
      product: found.products.slice(0, PRODUCT_LIMIT).map(productHit),
      category: rank(categories, (c) =>
        scoreSearch([{ text: c.name, weight: 4, infix: true }, { text: c.slug, weight: 3 }, { text: c.description, weight: 1 }], query),
      ).map((c) => ({
        ...BASE,
        kind: "category",
        id: c.id,
        href: categoryHref(c.slug),
        title: c.name,
        imageUrl: c.imageUrl,
        itemCount: products.filter((p) => p.category?.slug === c.slug).length,
      })),
      post: rank(posts, (p) =>
        scoreSearch([{ text: p.title, weight: 4, infix: true }, { text: p.tags.join(" "), weight: 2 }, { text: p.excerpt, weight: 1 }], query),
      ).map((p) => ({
        ...BASE,
        kind: "post",
        id: p.slug,
        href: `/blog/${p.slug}`,
        title: p.title,
        imageUrl: p.coverUrl,
      })),
    },
  };
}
