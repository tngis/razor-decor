import Fuse from "fuse.js";
import type { Product } from "@/types/domain";

/** Fuzzy search over names, categories and descriptions (tolerates typos). */
export function searchProducts(products: Product[], query: string): Product[] {
  const q = query.trim();
  if (!q) return [];
  const fuse = new Fuse(products, {
    keys: [
      { name: "name", weight: 3 },
      { name: "category.name", weight: 1.5 },
      { name: "shortDescription", weight: 1 },
    ],
    threshold: 0.38,
    ignoreLocation: true,
  });
  return fuse.search(q).map((r) => r.item);
}
