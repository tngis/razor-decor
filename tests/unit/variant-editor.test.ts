import { describe, expect, it } from "vitest";
import { optionsVariantsSchema, productSchema, type OptionsVariantsInput } from "@/features/admin/products/schema";
import { fillSkus, fromCombinations, NEW_VARIANT, renameOption, renameValue, type Catalog, type EditorOption, type EditorVariant } from "@/features/admin/products/variants";

const option = (name: string, ...values: string[]): EditorOption => ({ name, type: "other", helpText: "", values: values.map((value) => ({ value, swatch: "" })) });
const variant = (id: string, options: Record<string, string>, more: Partial<EditorVariant> = {}): EditorVariant => ({ ...NEW_VARIANT, id, sku: id.toUpperCase(), price: 1000, stock: null, options, ...more });
const sizes = (): Catalog => ({ options: [option("Хэмжээ", "30", "40")], variants: [variant("v30", { Хэмжээ: "30" }), variant("v40", { Хэмжээ: "40" })] });
const namesOf = (c: Catalog) => c.variants.map((v) => v.options["Хэмжээ"]);

describe("renaming", () => {
  it("renames in the variants too", () => {
    const value = renameValue(sizes(), 0, 0, "30 см");
    expect(value.options[0].values.map((v) => v.value)).toEqual(["30 см", "40"]);
    expect(namesOf(value)).toEqual(["30 см", "40"]);
    expect(renameOption(sizes(), 0, "Диаметр").variants[0].options).toEqual({ Диаметр: "30" });
  });
  it("leaves the variants alone when nobody knows whose they are", () => {
    const c = sizes();
    c.options[0].values.push({ value: "30", swatch: "" });
    expect(namesOf(renameValue(c, 0, 2, "300"))).toEqual(["30", "40"]);
  });
  it("keeps a value's variants while its field is empty", () => {
    expect(namesOf(renameValue(renameValue(sizes(), 0, 0, ""), 0, 0, "35"))).toEqual(["35", "40"]);
  });
});

describe("variants from the options", () => {
  it("keeps what there is and adds the rest", () => {
    const c = sizes();
    c.options[0].values.push({ value: "50", swatch: "" }, { value: " ", swatch: "" });
    const { next, dropped } = fromCombinations(c, c.variants);
    expect(next.map((v) => v.id)).toEqual(["v30", "v40", undefined]);
    expect(next[2]).toMatchObject({ options: { Хэмжээ: "50" }, price: 1000, stock: 0 });
    expect(dropped).toEqual([]);
  });
  it("brings back one that was removed on this page", () => {
    const { options, variants } = sizes();
    expect(fromCombinations({ options, variants: [variants[1]] }, variants).next).toEqual(variants);
  });
  it("does not bring back one that has another name now", () => {
    const c = sizes();
    const renamed = renameValue(c, 0, 0, "35");
    renamed.options[0].values.push({ value: "30", swatch: "" });
    expect(fromCombinations(renamed, c.variants).next.map((v) => v.id)).toEqual(["v30", "v40", undefined]);
  });
  it("names those that do not fit any more", () => {
    const { options, variants } = sizes();
    expect(fromCombinations({ options: [option("Хэмжээ", "40")], variants }, variants).dropped).toEqual([variants[0]]);
    expect(options).toHaveLength(1);
  });
  it("does not take the SKU of a removed one, which may be kept for its orders", () => {
    const old = variant("a", { Хэмжээ: "30" }, { sku: "GRILL-30" });
    expect(fillSkus([{ ...NEW_VARIANT, options: { Хэмжээ: "30" } }], "grill", [old])[0].sku).toBe("GRILL-30-2");
    expect(fillSkus([{ ...NEW_VARIANT, options: { Хэмжээ: "30" } }], "grill")[0].sku).toBe("GRILL-30");
  });
});

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const catalog = (more: Partial<EditorVariant>[] = [{}]): OptionsVariantsInput => ({
  productId: id(0),
  options: [{ name: "Хэмжээ ", type: "size", helpText: "", values: [{ value: "50 ", swatch: "" }] }],
  variants: more.map((m, i) => ({ ...variant(id(i + 1), { Хэмжээ: "50 " }), ...m })),
});
const messages = (input: OptionsVariantsInput) => optionsVariantsSchema.safeParse(input).error?.issues.map((i) => i.message) ?? [];

describe("what the server accepts", () => {
  it("does not mind a space at the end of a name", () => expect(messages(catalog())).toEqual([]));
  it("wants every option of a variant on sale, and only of those", () => {
    expect(messages(catalog([{ options: { Хэмжээ: "30" } }]))).toEqual([`${id(1).toUpperCase()}: «Хэмжээ» сонгоогүй байна`]);
    expect(messages(catalog([{}, { options: { Хэмжээ: "30", Өнгө: "Хар" }, isActive: false }]))).toEqual([]);
  });
  it("leaves the stock alone unless a number was typed", () => {
    expect(optionsVariantsSchema.parse(catalog()).variants[0].stock).toBeNull();
    expect(optionsVariantsSchema.parse(catalog([{ stock: 0 }])).variants[0].stock).toBe(0);
  });
  it("refuses in Mongolian", () => {
    const product = { name: "", slug: "", categoryId: "x", kind: "plate", shortDescription: "я".repeat(301), descriptionHtml: "", specs: [{ label: "", value: "я".repeat(301) }], customization: { mainMax: 0, subMax: 61, logo: true }, bundleNote: "я".repeat(201), leadTimeDays: 400, isReturnable: true, isActive: true, isFeatured: false };
    const refused = productSchema.safeParse(product).error!.issues;
    expect(refused.map((i) => i.path.at(-1))).toEqual(["name", "slug", "categoryId", "shortDescription", "label", "value", "mainMax", "subMax", "bundleNote", "leadTimeDays"]);
    const bad = catalog([{ price: -1, compareAtPrice: 0.5, stock: 2_000_000, sku: "", imageUrl: "x" }]);
    for (const text of [...refused.map((i) => i.message), ...messages(bad)]) expect(text).toMatch(/[А-Яа-яӨөҮүЁё]/);
    expect(messages(bad)).toHaveLength(5);
  });
});
