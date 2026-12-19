import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { z } from "zod";
import { UB_TZ } from "@/lib/format";

/* ------------------------------------------------------------------ */
/* Ulaanbaatar time <-> <input type="datetime-local"> value             */
/* ------------------------------------------------------------------ */

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** ISO timestamp -> "yyyy-MM-ddTHH:mm" in Ulaanbaatar time ("" for null). */
export function toUbInput(value: string | null | undefined): string {
  return value ? format(new TZDate(new Date(value), UB_TZ), "yyyy-MM-dd'T'HH:mm") : "";
}

/** "yyyy-MM-ddTHH:mm" read as Ulaanbaatar time -> UTC ISO string (null for ""). */
export function fromUbInput(value: string): string | null {
  const m = LOCAL_RE.exec(value);
  if (!m) return null;
  const d = new TZDate(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0, UB_TZ);
  return new Date(d.getTime()).toISOString();
}

/* ------------------------------------------------------------------ */
/* Hero slides                                                          */
/* ------------------------------------------------------------------ */

const isSafeHref = (v: string) => (v.startsWith("/") && !v.startsWith("//")) || /^https?:\/\//i.test(v);
const localDateTime = z.string().refine((v) => v === "" || LOCAL_RE.test(v), "Огноо буруу байна");

export const heroSlideSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(1, "Гарчиг оруулна уу").max(120, "120 тэмдэгтээс ихгүй"),
    subtitle: z.string().trim().max(300, "300 тэмдэгтээс ихгүй"),
    imageUrl: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => v === "" || isSafeHref(v), "Зургийн холбоос буруу байна"),
    ctaLabel: z.string().trim().max(40, "40 тэмдэгтээс ихгүй"),
    ctaHref: z
      .string()
      .trim()
      .max(500)
      .refine((v) => v === "" || isSafeHref(v), "“/” эсвэл “https://”-ээр эхэлнэ"),
    isActive: z.boolean(),
    startsAt: localDateTime,
    endsAt: localDateTime,
  })
  .refine((v) => !v.ctaLabel === !v.ctaHref, { path: ["ctaHref"], message: "Товчны текст, холбоос хоёуланг бөглөнө үү" })
  .refine((v) => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, { path: ["endsAt"], message: "Дуусах огноо эхлэхээс хойш байна" });

export type HeroSlideInput = z.infer<typeof heroSlideSchema>;

export type HeroSlideRow = {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_href: string | null;
  position: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

export type HeroStatus = "live" | "scheduled" | "ended" | "hidden";

export function heroStatus(s: Pick<HeroSlideRow, "is_active" | "starts_at" | "ends_at">, now = Date.now()): HeroStatus {
  if (!s.is_active) return "hidden";
  if (s.starts_at && new Date(s.starts_at).getTime() > now) return "scheduled";
  if (s.ends_at && new Date(s.ends_at).getTime() <= now) return "ended";
  return "live";
}

export const HERO_STATUS_LABEL: Record<HeroStatus, string> = {
  live: "Харагдаж байна",
  scheduled: "Товлосон",
  ended: "Хугацаа дууссан",
  hidden: "Нуусан",
};

/* ------------------------------------------------------------------ */
/* Settings                                                             */
/* ------------------------------------------------------------------ */

export const storeSettingsSchema = z.object({
  name: z.string().trim().min(1, "Нэр оруулна уу").max(100),
  phone: z.string().trim().max(60),
  email: z.union([z.literal(""), z.email("Имэйл буруу байна")]),
  address: z.string().trim().max(300),
  hours: z.string().trim().max(200),
});

export type StoreSettings = z.infer<typeof storeSettingsSchema>;

export const deliveryMethodSchema = z.object({
  /** Code before this edit; null for a new row. Used to block renaming codes that orders reference. */
  originalCode: z.string().nullable(),
  code: z
    .string()
    .trim()
    .min(1, "Код оруулна уу")
    .max(40)
    .regex(/^[a-z0-9_]+$/, "Зөвхөн жижиг латин үсэг, тоо, “_”"),
  label: z.string().trim().min(1, "Нэр оруулна уу").max(80),
  fee: z.number().int("Бүхэл тоо").min(0).max(1_000_000),
  eta: z.string().trim().max(60),
});

export const deliveryMethodsSchema = z
  .array(deliveryMethodSchema)
  .min(1, "Дор хаяж нэг хүргэлтийн арга байх ёстой")
  .max(20)
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((m, i) => {
      if (seen.has(m.code)) ctx.addIssue({ code: "custom", path: [i, "code"], message: "Код давхардсан байна" });
      seen.add(m.code);
    });
  });

export type DeliveryMethodInput = z.infer<typeof deliveryMethodSchema>;

/** Checkout treats this code specially (no address needed), so it can never be renamed. */
export const PICKUP_CODE = "pickup";

export const reservationSettingsSchema = z.object({
  ttl_minutes: z.number().int("Бүхэл тоо").min(5, "5-аас багагүй").max(1440, "1440-өөс ихгүй"),
});
