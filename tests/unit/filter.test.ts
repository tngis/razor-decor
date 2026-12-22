import { describe, expect, it } from "vitest";
import { demoProducts } from "@/features/catalog/demo-data";
import { applyCatalogView, parseCatalogView } from "@/features/catalog/filter";
import { searchProducts } from "@/features/catalog/search";

describe("catalog view", () => {
  it("reads the category and sort from the URL", () => {
    expect(parseCatalogView({ category: "car", sort: "price_asc" })).toEqual({ category: "car", sort: "price_asc" });
    expect(parseCatalogView({ sort: "bogus" })).toEqual({ category: undefined, sort: "new" });
    expect(parseCatalogView({ sort: "toString" }).sort).toBe("new");
  });

  it("shows everything without a category, one category with it, in order", () => {
    expect(applyCatalogView(demoProducts, { sort: "new" })).toHaveLength(demoProducts.length);
    const car = applyCatalogView(demoProducts, { category: "car", sort: "price_asc" });
    expect(car.length).toBeGreaterThan(0);
    expect(car.every((p) => p.category?.slug === "car")).toBe(true);
    expect(car.map((p) => p.minPrice)).toEqual(car.map((p) => p.minPrice).sort((a, b) => a - b));
  });

  it("fuzzy-searches with typos", () => {
    expect(searchProducts(demoProducts, "дугаар").products[0]?.slug).toMatch(/number|plate/);
    const typo = searchProducts(demoProducts, "hubkap");
    expect(typo.approximate).toBe(true);
    expect(typo.products.map((p) => p.slug)).toContain("hubcap");
  });
});
