import { z } from "zod";

/** Mongolian Cyrillic -> Latin, used to suggest URL slugs from product names. */
const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "i",
  к: "k", л: "l", м: "m", н: "n", о: "o", ө: "u", п: "p", р: "r", с: "s", т: "t", у: "u",
  ү: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y", ь: "", э: "e",
  ю: "yu", я: "ya",
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .split("")
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const productSchema = z
  .object({
    id: z.guid().optional(),
    name: z.string().trim().min(2, "Нэр хэт богино").max(160),
    slug: z.string().trim().regex(SLUG_RE, "Slug зөвхөн латин жижиг үсэг, тоо, зураас").max(80),
    categoryId: z.guid().nullable(),
    kind: z.enum(["standard", "plate"]),
    shortDescription: optText(300),
    descriptionHtml: optText(50_000),
    specs: z
      .array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(300) }))
      .max(40),
    customization: z
      .object({
        mainMax: z.number().int().min(1).max(40),
        subMax: z.number().int().min(0).max(60),
        logo: z.boolean(),
      })
      .nullable(),
    bundleNote: optText(200),
    leadTimeDays: z.number().int().min(0).max(365).nullable(),
    isReturnable: z.boolean(),
    isActive: z.boolean(),
    isFeatured: z.boolean(),
  })
  .refine((p) => p.kind !== "plate" || p.customization, {
    message: "Дугаарын тохиргоо шаардлагатай",
    path: ["customization"],
  });

export type ProductInput = z.input<typeof productSchema>;

export const OPTION_TYPES = ["color", "material", "size", "other"] as const;
export const OPTION_TYPE_LABEL: Record<(typeof OPTION_TYPES)[number], string> = {
  color: "Өнгө",
  material: "Материал",
  size: "Хэмжээ",
  other: "Бусад",
};

export const optionsVariantsSchema = z
  .object({
    productId: z.guid(),
    options: z
      .array(
        z.object({
          name: z.string().trim().min(1, "Сонголтын нэр хоосон").max(40),
          type: z.enum(OPTION_TYPES),
          helpText: optText(300),
          values: z
            .array(z.object({ value: z.string().trim().min(1).max(60), swatch: optText(200) }))
            .min(1, "Сонголт дор хаяж нэг утгатай байна")
            .max(50),
        }),
      )
      .max(5),
    variants: z
      .array(
        z.object({
          id: z.guid().optional(),
          sku: z.string().trim().min(1, "SKU хоосон").max(64),
          options: z.record(z.string(), z.string()),
          price: z.number().int().min(0),
          compareAtPrice: z.number().int().min(0).nullable(),
          stock: z.number().int().min(0),
          imageUrl: z.url().nullable(),
          isActive: z.boolean(),
        }),
      )
      .max(300),
  })
  .superRefine((d, ctx) => {
    const names = d.options.map((o) => o.name.toLowerCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", message: "Сонголтын нэр давхцаж байна" });
    for (const o of d.options) {
      const vals = o.values.map((v) => v.value.toLowerCase());
      if (new Set(vals).size !== vals.length) ctx.addIssue({ code: "custom", message: `"${o.name}" утга давхцаж байна` });
    }
    const skus = d.variants.map((v) => v.sku.toLowerCase());
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", message: "SKU давхцаж байна" });
    const combos = d.variants.map((v) => JSON.stringify(Object.entries(v.options).sort()));
    if (new Set(combos).size !== combos.length) ctx.addIssue({ code: "custom", message: "Ижил хослолтой хоёр variant байна" });
    for (const v of d.variants) {
      if (v.compareAtPrice != null && v.compareAtPrice <= v.price) {
        ctx.addIssue({ code: "custom", message: `${v.sku}: хуучин үнэ одоогийн үнээс их байх ёстой` });
      }
      for (const o of d.options) {
        const val = v.options[o.name];
        if (!val || !o.values.some((x) => x.value === val)) {
          ctx.addIssue({ code: "custom", message: `${v.sku}: "${o.name}" утга сонгоогүй` });
        }
      }
      for (const k of Object.keys(v.options)) {
        if (!d.options.some((o) => o.name === k)) ctx.addIssue({ code: "custom", message: `${v.sku}: "${k}" сонголт байхгүй` });
      }
    }
  });

export type OptionsVariantsInput = z.input<typeof optionsVariantsSchema>;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export const imageUploadSchema = z.object({
  productId: z.guid(),
  name: z.string().min(1).max(200),
  size: z.number().int().positive().max(IMAGE_MAX_BYTES, "Зураг 10MB-аас их байна"),
  type: z.enum(IMAGE_TYPES, "Зөвхөн JPG, PNG, WEBP, AVIF зураг"),
});

export const imagesUpdateSchema = z.object({
  productId: z.guid(),
  images: z
    .array(z.object({ id: z.guid(), alt: optText(200), colorValue: optText(60) }))
    .max(60),
});

/** First zod issue as a readable message. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Буруу өгөгдөл";
}
