import { z } from "zod";

/**
 * Home page block config, stored in settings under the 'home_sections' key.
 * Shared by the storefront home page and the admin editor (no server-only imports).
 */
export const HOME_BLOCK_TYPES = [
  "categories",
  "featured",
  "new_arrivals",
  "best_sellers",
  "category_products",
  "factory_banner",
  "cnc_promo",
] as const;

export type HomeBlockType = (typeof HOME_BLOCK_TYPES)[number];

export const HOME_BLOCK_META: Record<
  HomeBlockType,
  { label: string; description: string; defaultTitle: string; defaultLimit?: number; multiple?: boolean }
> = {
  categories: { label: "Ангиллууд", description: "Идэвхтэй ангиллуудын зурагтай жагсаалт", defaultTitle: "Ангилал" },
  featured: { label: "Онцлох бүтээгдэхүүн", description: "«Онцлох» гэж тэмдэглэсэн бараа", defaultTitle: "Онцлох бүтээгдэхүүн", defaultLimit: 8 },
  new_arrivals: { label: "Шинэ бүтээгдэхүүн", description: "Хамгийн сүүлд нэмэгдсэн бараа", defaultTitle: "Шинэ бүтээгдэхүүн", defaultLimit: 8 },
  best_sellers: { label: "Их зарагдсан", description: "Зарагдсан тоогоор эрэмбэлсэн бараа", defaultTitle: "Их зарагдсан", defaultLimit: 8 },
  category_products: {
    label: "Ангиллын бараа",
    description: "Сонгосон нэг ангиллын бараа",
    defaultTitle: "",
    defaultLimit: 8,
    multiple: true,
  },
  factory_banner: { label: "Үйлдвэрийн баннер", description: "«Үйлдвэрээс шууд» танилцуулга хэсэг", defaultTitle: "Үйлдвэрээс шууд таны гарт" },
  cnc_promo: { label: "CNC баннер", description: "CNC зүсвэрийн үнийн санал авах урилга", defaultTitle: "Өөрийн зургаар CNC зүсвэр хийлгэх" },
};

export const homeSectionSchema = z.object({
  type: z.enum(HOME_BLOCK_TYPES),
  enabled: z.boolean(),
  title: z.string().trim().max(80, "80 тэмдэгтээс ихгүй").optional(),
  categoryId: z.string().trim().max(64, "Ангилал буруу байна").optional(),
  limit: z.number("Тоо оруулна уу").int("Бүхэл тоо оруулна уу").min(1, "1-ээс багагүй").max(24, "24-өөс ихгүй").optional(),
});

export type HomeSection = z.infer<typeof homeSectionSchema>;

export const homeSectionsSchema = z
  .array(homeSectionSchema)
  .max(20, "Хэт олон хэсэг байна")
  .superRefine((list, ctx) => {
    const seen = new Set<HomeBlockType>();
    list.forEach((s, i) => {
      if (!HOME_BLOCK_META[s.type].multiple) {
        if (seen.has(s.type)) ctx.addIssue({ code: "custom", path: [i, "type"], message: "Давхардсан хэсэг байна" });
        seen.add(s.type);
      }
      if (s.type === "category_products" && !s.categoryId) {
        ctx.addIssue({ code: "custom", path: [i, "categoryId"], message: "Ангилал сонгоно уу" });
      }
    });
  });

/** Matches the home page layout before the config existed (also seeded by the migration). */
export const DEFAULT_HOME_SECTIONS: HomeSection[] = [
  { type: "categories", enabled: true },
  { type: "featured", enabled: true, limit: 8 },
  { type: "factory_banner", enabled: true },
  { type: "cnc_promo", enabled: true },
  { type: "new_arrivals", enabled: false, limit: 8 },
  { type: "best_sellers", enabled: false, limit: 8 },
];

/** Parses a stored value; falls back to the default layout when missing or invalid. */
export function parseHomeSections(value: unknown): HomeSection[] {
  const parsed = homeSectionsSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_HOME_SECTIONS;
}

/** For the editor: appends any single-use block missing from the stored list (disabled). */
export function withAllBlocks(list: HomeSection[]): HomeSection[] {
  const present = new Set(list.map((s) => s.type));
  const missing = HOME_BLOCK_TYPES.filter((t) => !HOME_BLOCK_META[t].multiple && !present.has(t)).map(
    (type): HomeSection => ({ type, enabled: false, ...(HOME_BLOCK_META[type].defaultLimit ? { limit: HOME_BLOCK_META[type].defaultLimit } : {}) }),
  );
  return [...list, ...missing];
}
