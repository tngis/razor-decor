import { describe, expect, it } from "vitest";
import { demoProducts } from "@/features/catalog/demo-data";
import { searchProducts } from "@/features/catalog/search";
import { isSearchable, normalizeSearchText, scoreSearch } from "@/lib/search";

const slugs = (q: string) => searchProducts(demoProducts, q).products.map((p) => p.slug);

describe("search normalization", () => {
  it("folds Cyrillic, accents and Latin spellings together", () => {
    expect(normalizeSearchText("Хаалганы гоёл")).toBe("haalgani goyol");
    expect(normalizeSearchText("khaalga")).toBe(normalizeSearchText("хаалга"));
    expect(normalizeSearchText("Hermès №5")).toBe("hermes no5");
    // ё typed as е + combining diaeresis
    expect(normalizeSearchText("гое\u0308л")).toBe("goyol");
  });

  it("reads ө as both o and u", () => {
    for (const q of ["өнгө", "ongo", "ungu"]) expect(scoreSearch([{ text: "Өнгө", weight: 1 }], q)).toBeGreaterThan(0);
  });

  it("needs two folded characters", () => {
    expect(isSearchable(" т ")).toBe(false);
    expect(isSearchable("ть")).toBe(false);
    expect(isSearchable("R1")).toBe(true);
  });
});

describe("product search", () => {
  it("finds Cyrillic names typed in Latin", () => {
    expect(slugs("haalga")[0]).toBe("gate-ornament");
    expect(slugs("dugaar")).toEqual(expect.arrayContaining(["phone-plate", "house-number"]));
  });

  it("needs every word, in any order", () => {
    expect(slugs("дугаар гэрийн")).toEqual(["house-number"]);
  });

  it("ranks a name match above a category or option match", () => {
    expect(slugs("гал")[0]).toBe("fire-pit");
    expect(slugs("R16")).toEqual(["hubcap"]);
  });

  it("puts a sold-out product behind an equal match", () => {
    const [p] = demoProducts;
    const gone = { ...p, id: "gone", variants: p.variants.map((v) => ({ ...v, available: 0 })) };
    expect(searchProducts([gone, p], p.name).products.map((x) => x.id)).toEqual([p.id, "gone"]);
  });

  it("returns nothing for blank or nonsense queries", () => {
    expect(slugs("  ")).toEqual([]);
    expect(slugs("qwrtpsdf")).toEqual([]);
  });
});
