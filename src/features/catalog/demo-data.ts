import type { Category, Product, ProductVariant } from "@/types/domain";

/**
 * Demo catalog used only when Supabase env vars are not set (local UI work,
 * preview builds). Mirrors supabase/seed.sql. Prices are placeholders.
 */

export const demoCategories: Category[] = [
  { id: "c1", slug: "car", name: "Машины гоёл", description: "Дугуйн малгай, дугаарын хавтан болон машины төмөр гоёл", imageUrl: null },
  { id: "c2", slug: "home", name: "Гэр ахуй", description: "Ханын чимэглэл, тавиур, гэрийн дугаар", imageUrl: null },
  { id: "c3", slug: "outdoor", name: "Гадна тохижилт", description: "Хашаа, хаалганы гоёл, гал голомт", imageUrl: null },
];

const cat = (slug: string) => {
  const c = demoCategories.find((x) => x.slug === slug)!;
  return { slug: c.slug, name: c.name };
};

function cross<T extends Record<string, string>>(
  axes: { name: string; values: { v: string; code: string; extra: number }[] }[],
): { options: T; code: string; extra: number }[] {
  return axes.reduce<{ options: T; code: string; extra: number }[]>(
    (acc, axis) =>
      acc.flatMap((a) =>
        axis.values.map((val) => ({
          options: { ...a.options, [axis.name]: val.v } as T,
          code: a.code ? `${a.code}-${val.code}` : val.code,
          extra: a.extra + val.extra,
        })),
      ),
    [{ options: {} as T, code: "", extra: 0 }],
  );
}

function variants(prefix: string, base: number, combos: ReturnType<typeof cross>, stock = 8): ProductVariant[] {
  return combos.map((c) => ({
    id: `${prefix}-${c.code}`,
    sku: `${prefix}-${c.code}`,
    options: c.options,
    price: base + c.extra,
    compareAtPrice: null,
    available: stock,
    imageUrl: null,
  }));
}

const base = {
  descriptionHtml: null,
  specs: [],
  bundleNote: null,
  leadTimeDays: null,
  isReturnable: true,
  isFeatured: false,
  ratingAvg: 0,
  ratingCount: 0,
  soldCount: 0,
  customization: null,
  images: [],
  kind: "standard" as const,
};

const hubcapVariants = variants(
  "HUB",
  120000,
  cross([
    { name: "Өнгө", values: [{ v: "Хар", code: "BLK", extra: 0 }, { v: "Мөнгөлөг", code: "SLV", extra: 0 }, { v: "Хүрэл", code: "BRZ", extra: 0 }] },
    { name: "Материал", values: [{ v: "Хар төмөр", code: "FE", extra: 0 }, { v: "Зэвэрдэггүй ган", code: "SS", extra: 60000 }] },
    { name: "Хэмжээ", values: [{ v: "R14", code: "R14", extra: 0 }, { v: "R15", code: "R15", extra: 10000 }, { v: "R16", code: "R16", extra: 20000 }, { v: "R17", code: "R17", extra: 30000 }] },
  ]),
).map((v) => (v.sku.startsWith("HUB-BRZ") && v.sku.endsWith("R17") ? { ...v, available: 0 } : v));

export const demoProducts: Product[] = [
  {
    ...base,
    id: "p1",
    slug: "hubcap",
    name: "Дугуйн малгай (hubcap)",
    category: cat("car"),
    shortDescription: "Лазераар зүсэж, нунтаг будгаар бүрсэн дугуйн малгай.",
    descriptionHtml: "<p>Лазераар зүсэж, нунтаг будгаар бүрсэн дугуйн малгай. Ихэнх суудлын машинд тохирно.</p>",
    specs: [
      { label: "Зузаан", value: "2 мм" },
      { label: "Бүрээс", value: "Нунтаг будаг" },
    ],
    bundleNote: "Нэг иж бүрдэлд 4 ширхэг",
    isFeatured: true,
    minPrice: 120000,
    ratingAvg: 4.8,
    ratingCount: 24,
    soldCount: 61,
    createdAt: "2026-11-01T00:00:00Z",
    options: [
      { name: "Өнгө", type: "color", helpText: null, values: [{ value: "Хар", swatch: "#111111" }, { value: "Мөнгөлөг", swatch: "#C4C4C0" }, { value: "Хүрэл", swatch: "#8A6A3E" }] },
      { name: "Материал", type: "material", helpText: null, values: [{ value: "Хар төмөр", swatch: null }, { value: "Зэвэрдэггүй ган", swatch: null }] },
      { name: "Хэмжээ", type: "size", helpText: "Дугуйн хажуу талд бичсэн R тоог харна уу. Жишээ нь 205/55 R16 бол R16.", values: ["R14", "R15", "R16", "R17"].map((value) => ({ value, swatch: null })) },
    ],
    variants: hubcapVariants,
  },
  {
    ...base,
    id: "p2",
    slug: "phone-plate",
    name: "Утасны дугаарын хавтан",
    kind: "plate",
    category: cat("car"),
    shortDescription: "Утасны дугаар, лого, бичвэрээ оруулаад захиалаарай.",
    descriptionHtml: "<p>Машины салхины шилний дотор талд тавих утасны дугаарын хавтан. Захиалга бүрийг тусад нь хийнэ.</p>",
    specs: [
      { label: "Материал", value: "Хар төмөр, 1.5 мм" },
      { label: "Бичвэр", value: "Лазер зүсвэр" },
    ],
    leadTimeDays: 3,
    isReturnable: false,
    isFeatured: true,
    minPrice: 35000,
    ratingAvg: 4.9,
    ratingCount: 41,
    soldCount: 140,
    createdAt: "2026-11-20T00:00:00Z",
    customization: { mainMax: 14, subMax: 32, logo: true },
    options: [
      { name: "Өнгө", type: "color", helpText: null, values: [{ value: "Хар", swatch: "#111111" }, { value: "Цагаан", swatch: "#FAFAF7" }, { value: "Ган", swatch: "linear-gradient(135deg,#E4E4E0,#A6A6A1 55%,#D4D4D0)" }] },
      { name: "Хэмжээ", type: "size", helpText: null, values: [{ value: "20 × 6 см", swatch: null }, { value: "25 × 7 см", swatch: null }] },
    ],
    variants: variants(
      "PLATE",
      35000,
      cross([
        { name: "Өнгө", values: [{ v: "Хар", code: "BLK", extra: 0 }, { v: "Цагаан", code: "WHT", extra: 0 }, { v: "Ган", code: "STL", extra: 0 }] },
        { name: "Хэмжээ", values: [{ v: "20 × 6 см", code: "S", extra: 0 }, { v: "25 × 7 см", code: "L", extra: 8000 }] },
      ]),
      100,
    ),
  },
  {
    ...base,
    id: "p3",
    slug: "house-number",
    name: "Гэрийн дугаар",
    category: cat("home"),
    shortDescription: "Хаалга, хашаанд зориулсан төмөр дугаар.",
    isFeatured: true,
    minPrice: 45000,
    ratingAvg: 4.7,
    ratingCount: 9,
    createdAt: "2026-12-01T00:00:00Z",
    options: [{ name: "Өнгө", type: "color", helpText: null, values: [{ value: "Хар", swatch: "#111111" }, { value: "Хүрэл", swatch: "#8A6A3E" }] }],
    variants: [
      { id: "HN-BLK", sku: "HN-BLK", options: { Өнгө: "Хар" }, price: 45000, compareAtPrice: null, available: 20, imageUrl: null },
      { id: "HN-BRZ", sku: "HN-BRZ", options: { Өнгө: "Хүрэл" }, price: 49000, compareAtPrice: null, available: 12, imageUrl: null },
    ],
  },
  {
    ...base,
    id: "p4",
    slug: "wall-mountain",
    name: "Ханын чимэглэл: Уул",
    category: cat("home"),
    shortDescription: "Монгол уулсын дүрстэй ханын төмөр чимэглэл.",
    isFeatured: true,
    minPrice: 89000,
    createdAt: "2026-12-05T00:00:00Z",
    options: [{ name: "Хэмжээ", type: "size", helpText: null, values: [{ value: "60 см", swatch: null }, { value: "90 см", swatch: null }] }],
    variants: [
      { id: "WM-60", sku: "WM-60", options: { Хэмжээ: "60 см" }, price: 89000, compareAtPrice: null, available: 6, imageUrl: null },
      { id: "WM-90", sku: "WM-90", options: { Хэмжээ: "90 см" }, price: 129000, compareAtPrice: null, available: 3, imageUrl: null },
    ],
  },
  {
    ...base,
    id: "p5",
    slug: "gate-ornament",
    name: "Хаалганы гоёл",
    category: cat("outdoor"),
    shortDescription: "Хашааны хаалганд тохирох хээтэй гоёл.",
    minPrice: 150000,
    createdAt: "2026-10-10T00:00:00Z",
    options: [{ name: "Материал", type: "material", helpText: null, values: [{ value: "Хар төмөр", swatch: null }, { value: "Зэвэрдэггүй ган", swatch: null }] }],
    variants: [
      { id: "GO-FE", sku: "GO-FE", options: { Материал: "Хар төмөр" }, price: 150000, compareAtPrice: null, available: 4, imageUrl: null },
      { id: "GO-SS", sku: "GO-SS", options: { Материал: "Зэвэрдэггүй ган" }, price: 240000, compareAtPrice: null, available: 2, imageUrl: null },
    ],
  },
  {
    ...base,
    id: "p6",
    slug: "fire-pit",
    name: "Гал голомт (fire pit)",
    category: cat("outdoor"),
    shortDescription: "Гадаа тавих төмөр гал голомт.",
    minPrice: 320000,
    createdAt: "2026-09-15T00:00:00Z",
    options: [{ name: "Хэмжээ", type: "size", helpText: null, values: [{ value: "Ø60 см", swatch: null }, { value: "Ø80 см", swatch: null }] }],
    variants: [
      { id: "FP-60", sku: "FP-60", options: { Хэмжээ: "Ø60 см" }, price: 320000, compareAtPrice: null, available: 5, imageUrl: null },
      { id: "FP-80", sku: "FP-80", options: { Хэмжээ: "Ø80 см" }, price: 420000, compareAtPrice: null, available: 0, imageUrl: null },
    ],
  },
];
