import { describe, expect, it } from "vitest";
import { demoProducts } from "@/features/catalog/demo-data";
import { findVariant, isValueAvailable, missingOptions, priceRange } from "@/features/catalog/variants";

const hubcap = demoProducts.find((p) => p.slug === "hubcap")!;

describe("variant selection", () => {
  it("finds a variant only when every option is chosen", () => {
    expect(findVariant(hubcap, { Өнгө: "Хар", Материал: "Хар төмөр" })).toBeUndefined();
    const v = findVariant(hubcap, { Өнгө: "Хар", Материал: "Хар төмөр", Хэмжээ: "R16" });
    expect(v?.sku).toBe("HUB-BLK-FE-R16");
    expect(v?.price).toBe(140000);
  });

  it("lists missing options in display order", () => {
    expect(missingOptions(hubcap, { Материал: "Хар төмөр" })).toEqual(["Өнгө", "Хэмжээ"]);
  });

  it("marks sold-out combinations unavailable", () => {
    expect(isValueAvailable(hubcap, { Өнгө: "Хүрэл", Материал: "Хар төмөр" }, "Хэмжээ", "R17")).toBe(false);
    expect(isValueAvailable(hubcap, { Өнгө: "Хар" }, "Хэмжээ", "R17")).toBe(true);
  });

  it("narrows the price range as options are picked", () => {
    expect(priceRange(hubcap.variants, {})).toEqual({ min: 120000, max: 210000 });
    expect(priceRange(hubcap.variants, { Материал: "Зэвэрдэггүй ган" })).toEqual({ min: 180000, max: 210000 });
  });
});
