import Fuse from "fuse.js";
import { isSearchable, normalizeSearchText, scoreSearch } from "@/lib/search";
import type { Product } from "@/types/domain";

export const isSoldOut = (p: Product) => p.variants.every((v) => v.available <= 0);

function productScore(p: Product, query: string): number {
  const score = scoreSearch(
    [
      { text: p.name, weight: 4, infix: true },
      { text: p.slug, weight: 3 },
      { text: p.category?.name, weight: 2 },
      ...p.options.flatMap((o) => o.values.map((v) => ({ text: v.value, weight: 1.5 }))),
      ...p.variants.map((v) => ({ text: v.sku, weight: 1.5 })),
      { text: p.shortDescription, weight: 1 },
    ],
    query,
  );
  // Sold-out products stay findable, just behind equally good matches.
  return score && isSoldOut(p) ? score - 0.5 : score;
}

/**
 * Ranked product search. Every word must match; only when nothing does, a
 * fuzzy pass over names, slugs and categories catches typos (`approximate`).
 */
export function searchProducts(products: Product[], query: string): { products: Product[]; approximate: boolean } {
  if (!isSearchable(query)) return { products: [], approximate: false };
  const exact = products
    .map((product) => ({ product, score: productScore(product, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name, "mn"));
  if (exact.length) return { products: exact.map((r) => r.product), approximate: false };

  const fuse = new Fuse(
    products.map((product) => ({
      product,
      name: normalizeSearchText(product.name),
      slug: normalizeSearchText(product.slug),
      category: normalizeSearchText(product.category?.name ?? ""),
    })),
    { keys: [{ name: "name", weight: 3 }, { name: "slug", weight: 2 }, { name: "category", weight: 1 }], threshold: 0.38, ignoreLocation: true },
  );
  const close = fuse.search(normalizeSearchText(query.trim())).map((r) => r.item.product);
  return { products: close, approximate: close.length > 0 };
}
