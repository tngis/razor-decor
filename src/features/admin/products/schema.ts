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

const upTo = (what: string, max: number) => `${what} ${max.toLocaleString("en-US")} тэмдэгтээс ихгүй байна`;
const whole = (what: string, min: number, max: number) => {
  const message = `${what} ${min}–${max} хооронд бүхэл тоо байна`;
  return z.number(message).int(message).min(min, message).max(max, message);
};

const optText = (what: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, upTo(what, max))
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const productSchema = z
  .object({
    id: z.guid().optional(),
    name: z.string().trim().min(2, "Нэр оруулна уу").max(160, upTo("Нэр", 160)),
    slug: z.string().trim().regex(SLUG_RE, "Slug оруулна уу: латин жижиг үсэг, тоо, зураас").max(80, upTo("Slug", 80)),
    categoryId: z.guid("Ангилал олдсонгүй").nullable(),
    kind: z.enum(["standard", "plate"], "Төрөл буруу байна"),
    shortDescription: optText("Богино тайлбар", 300),
    descriptionHtml: optText("Дэлгэрэнгүй тайлбар", 50_000),
    specs: z
      .array(
        z.object({
          label: z.string().trim().min(1, "Үзүүлэлтийн нэр хоосон").max(80, upTo("Үзүүлэлтийн нэр", 80)),
          value: z.string().trim().min(1, "Үзүүлэлтийн утга хоосон").max(300, upTo("Үзүүлэлтийн утга", 300)),
        }),
      )
      .max(40, "Үзүүлэлт 40-өөс ихгүй байна"),
    customization: z
      .object({
        mainMax: whole("Үндсэн бичвэр", 1, 40),
        subMax: whole("Дэд бичвэр", 0, 60),
        logo: z.boolean(),
      })
      .nullable(),
    bundleNote: optText("Багцын тайлбар", 200),
    leadTimeDays: whole("Хугацаа", 0, 365).nullable(),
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

const money = z.number("Үнэ буруу байна").int("Үнэ бүхэл тоо байна").min(0, "Үнэ сөрөг байж болохгүй").max(1_000_000_000, "Үнэ хэт их байна");
const amount = z.number("Үлдэгдэл буруу байна").int("Үлдэгдэл бүхэл тоо байна").min(0, "Үлдэгдэл сөрөг байж болохгүй").max(1_000_000, "Үлдэгдэл хэт их байна");

export const optionsVariantsSchema = z
  .object({
    productId: z.guid(),
    options: z
      .array(
        z.object({
          name: z.string().trim().min(1, "Сонголтын нэр хоосон").max(40, upTo("Сонголтын нэр", 40)),
          type: z.enum(OPTION_TYPES, "Сонголтын төрөл буруу байна"),
          helpText: optText("Сонголтын тайлбар", 300),
          values: z
            .array(z.object({ value: z.string().trim().min(1, "Сонголтын утга хоосон").max(60, upTo("Сонголтын утга", 60)), swatch: optText("Өнгөний код", 200) }))
            .min(1, "Сонголт дор хаяж нэг утгатай байна")
            .max(50, "Нэг сонголтод 50-иас ихгүй утга байна"),
        }),
      )
      .max(5, "Сонголт 5-аас ихгүй байна"),
    variants: z
      .array(
        z.object({
          id: z.guid().optional(),
          sku: z.string().trim().min(1, "SKU хоосон").max(64, upTo("SKU", 64)),
          options: z.record(z.string().trim(), z.string().trim()),
          price: money,
          compareAtPrice: money.nullable(),
          /** Of a variant that exists: null leaves it alone. */
          stock: amount.nullable(),
          /** What it was when the new number was typed. */
          expectedStock: amount.optional(),
          imageUrl: z.url("Хувилбарын зургийн хаяг буруу байна").nullable(),
          isActive: z.boolean(),
        }),
      )
      .max(300, "Хувилбар 300-аас ихгүй байна"),
  })
  .superRefine((d, ctx) => {
    const names = d.options.map((o) => o.name.toLowerCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", message: "Сонголтын нэр давхцаж байна" });
    for (const o of d.options) {
      const vals = o.values.map((v) => v.value.toLowerCase());
      if (new Set(vals).size !== vals.length) ctx.addIssue({ code: "custom", message: `«${o.name}»: утга давхцаж байна` });
    }
    const skus = d.variants.map((v) => v.sku.toLowerCase());
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", message: "SKU давхцаж байна" });
    const combos = d.variants.map((v) => JSON.stringify(Object.entries(v.options).sort()));
    if (new Set(combos).size !== combos.length) ctx.addIssue({ code: "custom", message: "Ижил хослолтой хоёр хувилбар байна" });
    for (const v of d.variants) {
      if (v.compareAtPrice != null && v.compareAtPrice <= v.price) {
        ctx.addIssue({ code: "custom", message: `${v.sku}: хуучин үнэ одоогийн үнээс их байх ёстой` });
      }
      // One that is only kept for the orders it is part of may have a value that is no longer offered.
      if (!v.isActive) continue;
      for (const o of d.options) {
        const val = v.options[o.name];
        if (!val || !o.values.some((x) => x.value === val)) {
          ctx.addIssue({ code: "custom", message: `${v.sku}: «${o.name}» сонгоогүй байна` });
        }
      }
      for (const k of Object.keys(v.options)) {
        if (!d.options.some((o) => o.name === k)) ctx.addIssue({ code: "custom", message: `${v.sku}: «${k}» сонголт байхгүй` });
      }
    }
  });

export type OptionsVariantsInput = z.input<typeof optionsVariantsSchema>;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export const imageUploadSchema = z.object({
  productId: z.guid(),
  name: z.string().min(1, "Файлын нэр хоосон").max(200, "Файлын нэр хэт урт байна"),
  size: z.number("Файлын хэмжээ буруу байна").int().positive("Файл хоосон байна").max(IMAGE_MAX_BYTES, "Зураг 10MB-аас их байна"),
  type: z.enum(IMAGE_TYPES, "Зөвхөн JPG, PNG, WEBP, AVIF зураг"),
});

export const imagesUpdateSchema = z.object({
  productId: z.guid(),
  images: z
    .array(z.object({ id: z.guid("Зураг олдсонгүй"), alt: optText("Зургийн тайлбар", 200), colorValue: optText("Зургийн өнгө", 60) }))
    .max(60, "Зураг 60-аас ихгүй байна"),
});

/** First zod issue as a readable message. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Буруу өгөгдөл";
}
