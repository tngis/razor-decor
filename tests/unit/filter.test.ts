import { describe, expect, it } from "vitest";
import { demoProducts } from "@/features/catalog/demo-data";
import { applyFilters, parseFilters } from "@/features/catalog/filter";
import { searchProducts } from "@/features/catalog/search";

describe("catalog filters", () => {
  it("parses URL params", () => {
    expect(parseFilters({ color: "Хар,Хүрэл", min: "50000", sort: "bogus" })).toMatchObject({
      color: ["Хар", "Хүрэл"],
      minPrice: 50000,
      sort: "new",
    });
  });

  it("filters by option values and price, then sorts", () => {
    const out = applyFilters(demoProducts, { material: ["Зэвэрдэггүй ган"], sort: "price_asc" });
    expect(out.map((p) => p.slug)).toEqual(["hubcap", "gate-ornament"]);
    const cheap = applyFilters(demoProducts, { maxPrice: 50000 });
    expect(cheap.every((p) => p.minPrice <= 50000)).toBe(true);
  });

  it("fuzzy-searches with typos", () => {
    expect(searchProducts(demoProducts, "дугаар").products[0]?.slug).toMatch(/number|plate/);
    const typo = searchProducts(demoProducts, "hubkap");
    expect(typo.approximate).toBe(true);
    expect(typo.products.map((p) => p.slug)).toContain("hubcap");
  });
});
