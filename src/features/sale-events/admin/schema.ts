import { z } from "zod";
import { formatMNT } from "@/lib/format";

export { fromUbInput, toUbInput } from "@/features/admin/content/schemas";

const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const isSafeUrl = (v: string) => (v.startsWith("/") && !v.startsWith("//")) || /^https?:\/\//i.test(v);

export const saleItemSchema = z
  .object({
    productId: z.guid(),
    /** all = every variant of the product (including ones added later) */
    scope: z.enum(["all", "variants"]),
    variantIds: z.array(z.guid()).max(200, "Нэг бараанаас 200 хүртэл хувилбар сонгоно"),
    discountType: z.enum(["percent", "fixed"]),
    value: z.number("Хямдралаа тоогоор бичнэ үү").int("Бүхэл тоо оруулна уу"),
  })
  .refine((i) => i.scope === "all" || i.variantIds.length > 0, { path: ["variantIds"], message: "Хувилбар сонгоно уу" })
  .refine((i) => (i.discountType === "percent" ? i.value >= 1 && i.value <= 90 : i.value > 0), {
    path: ["value"],
    message: "Хувь 1–90, дүн 0-ээс их байна",
  });

export const saleEventSchema = z
  .object({
    id: z.guid().optional(),
    name: z.string().trim().min(1, "Нэр оруулна уу").max(80, "80 тэмдэгтээс ихгүй"),
    description: z.string().trim().max(500, "500 тэмдэгтээс ихгүй"),
    bannerUrl: z
      .string()
      .trim()
      .max(1000, "Зургийн холбоос хэт урт байна")
      .refine((v) => v === "" || isSafeUrl(v), "Зургийн холбоос буруу байна"),
    startsAt: z.string().regex(LOCAL_RE, "Эхлэх огноо оруулна уу"),
    endsAt: z.string().regex(LOCAL_RE, "Дуусах огноо оруулна уу"),
    isActive: z.boolean(),
    priority: z.number("Тоо оруулна уу").int("Бүхэл тоо оруулна уу").min(-1000, "−1000-аас багагүй").max(1000, "1000-аас ихгүй"),
    items: z.array(saleItemSchema).max(300, "Хэт олон бараа"),
  })
  .refine((v) => v.endsAt > v.startsAt, { path: ["endsAt"], message: "Дуусах огноо эхлэхээс хойш байна" })
  .refine((v) => new Set(v.items.map((i) => i.productId)).size === v.items.length, {
    path: ["items"],
    message: "Нэг бараа давхар орсон байна",
  })
  .refine((v) => !v.isActive || v.items.length > 0, { path: ["items"], message: "Идэвхжүүлэхийн өмнө бараа нэмнэ үү" });

export type SaleItemInput = z.infer<typeof saleItemSchema>;
export type SaleEventInput = z.infer<typeof saleEventSchema>;

/** `stopped`: switched off after orders were made at its prices, so no longer a draft. */
export type SaleStatus = "draft" | "stopped" | "scheduled" | "live" | "ended";

export function saleStatus(e: { is_active: boolean; starts_at: string; ends_at: string }, sold: boolean, now: number): SaleStatus {
  if (!e.is_active) return sold ? "stopped" : "draft";
  if (now < Date.parse(e.starts_at)) return "scheduled";
  if (now >= Date.parse(e.ends_at)) return "ended";
  return "live";
}

export const SALE_STATUS_LABEL: Record<SaleStatus, string> = {
  draft: "Ноорог",
  stopped: "Зогсоосон",
  scheduled: "Товлосон",
  live: "Идэвхтэй",
  ended: "Дууссан",
};

/** «10–20%», «5,000₮», «10–20%, 5,000₮»: the discounts of an event's rows. */
export function discountRange(items: readonly { discount_type: "percent" | "fixed"; value: number }[]): string | null {
  const span = (type: "percent" | "fixed", show: (n: number) => string) => {
    const values = items.filter((i) => i.discount_type === type).map((i) => i.value);
    if (!values.length) return [];
    const low = Math.min(...values);
    const high = Math.max(...values);
    return [low === high ? show(low) : `${show(low).slice(0, -1)}–${show(high)}`];
  };
  return [...span("percent", (n) => `${n}%`), ...span("fixed", formatMNT)].join(", ") || null;
}

/** Product + variants for the items picker. */
export type PickerProduct = {
  id: string;
  name: string;
  category: string | null;
  isActive: boolean;
  imageUrl: string | null;
  variants: { id: string; label: string; sku: string; price: number; isActive: boolean }[];
};

/** Another active, not-yet-ended event, for overlap warnings. */
export type OtherEvent = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  /** product ids targeted as a whole */
  productIds: string[];
  /** variant ids targeted individually */
  variantIds: string[];
};

/**
 * Admin PREVIEW of an unsaved draft only. Mirrors SQL
 * public.sale_discounted_price() exactly (integer ₮, round half up, valid only
 * when 1 <= result < price). The storefront and create_order() never use this:
 * they read the SQL function.
 */
export function previewSalePrice(price: number, type: "percent" | "fixed", value: number): number | null {
  const sp = type === "percent" ? Math.round((price * (100 - value)) / 100) : price - value;
  return sp >= 1 && sp < price ? sp : null;
}
