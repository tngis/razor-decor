/**
 * Address -> delivery zone (ported from Vonscent).
 *
 * Each zone in `settings.shipping.zones` lists the areas it covers:
 *   "MN1107"     — a whole district / сум
 *   "MN1107:12"  — 12-р хороо of Баянгол only
 * A хороо rule wins over a district rule. Anything outside Улаанбаатар that no
 * rule covers falls into the first deliverable remote zone (орон нутаг).
 */
import { z } from "zod";
import { UB_NAME, adm2CodeFor } from "./locations";

export const zoneSchema = z.object({
  code: z.string().trim().min(1).max(8),
  name: z.string().trim().min(1, "Бүсийн нэр хоосон").max(60),
  fee: z.number().int().min(0).max(1_000_000, "1,000,000₮-өөс ихгүй"),
  deliverable: z.boolean(),
  remote: z.boolean(),
  areas: z.array(z.string().regex(/^MN\d{2,4}(:\d{1,2})?$/)).max(800).default([]),
});

export const shippingSettingsSchema = z.object({
  zones: z.array(zoneSchema).min(1).max(12),
  pickup: z.object({
    enabled: z.boolean(),
    label: z.string().trim().min(1, "Нэр оруулна уу").max(80),
    note: z.string().trim().max(300).default(""),
  }),
});

export type ShippingZone = z.infer<typeof zoneSchema>;
export type ShippingSettings = z.infer<typeof shippingSettingsSchema>;

export const DEFAULT_SHIPPING: ShippingSettings = {
  zones: [
    { code: "A", name: "А бүс (хотын төв)", fee: 5000, deliverable: true, remote: false, areas: ["MN1107", "MN1119", "MN1125", "MN1122"] },
    { code: "B", name: "Б бүс (алслагдсан хороолол)", fee: 7000, deliverable: true, remote: false, areas: ["MN1110", "MN1116"] },
    { code: "C", name: "В бүс (захын хороолол)", fee: 9000, deliverable: true, remote: false, areas: [] },
    { code: "R", name: "Орон нутаг", fee: 10000, deliverable: true, remote: true, areas: ["MN1113", "MN1101", "MN1104"] },
    { code: "X", name: "Хүргэлт хийхгүй", fee: 0, deliverable: false, remote: false, areas: [] },
  ],
  pickup: { enabled: true, label: "Үйлдвэрээс очиж авах", note: "Захиалга бэлэн болмогц SMS-ээр мэдэгдэнэ." },
};

/** Stored settings, or the defaults when the row is missing/malformed (checkout must never crash on it). */
export function parseShipping(raw: unknown): ShippingSettings {
  const r = shippingSettingsSchema.safeParse(raw);
  return r.success ? r.data : DEFAULT_SHIPPING;
}

export function areaKey(adm2Code: string, khoroo?: number | null): string {
  return khoroo == null ? adm2Code : `${adm2Code}:${khoroo}`;
}

export type ZoneAddress = { city: string; district: string; khoroo?: number | null };

/** The zone covering an address, or null if none applies. */
export function resolveZone(zones: readonly ShippingZone[], address: ZoneAddress): ShippingZone | null {
  if (!address.city || !address.district) return null;
  const code = adm2CodeFor(address.city, address.district);
  if (code) {
    const exact = address.khoroo != null ? areaKey(code, address.khoroo) : null;
    let districtMatch: ShippingZone | null = null;
    for (const zone of zones) {
      if (exact && zone.areas.includes(exact)) return zone;
      if (!districtMatch && zone.areas.includes(code)) districtMatch = zone;
    }
    if (districtMatch) return districtMatch;
  }
  // Countryside without its own rule goes by bus/transport: the rural zone.
  if (address.city !== UB_NAME) return zones.find((z) => z.remote && z.deliverable) ?? null;
  // A city address no rule covers yet is charged like the first city zone (Vonscent behaviour).
  return zones.find((z) => z.deliverable && !z.remote) ?? null;
}

export type ShippingQuote =
  | { ok: true; zone: ShippingZone; fee: number; remote: boolean }
  | { ok: false; reason: "incomplete" | "unknown" | "undeliverable"; zone?: ShippingZone };

/** Fee for an address — the same function runs in checkout (display) and the order route (authoritative). */
export function quoteShipping(settings: ShippingSettings, address: ZoneAddress | null): ShippingQuote {
  if (!address?.city || !address.district) return { ok: false, reason: "incomplete" };
  const zone = resolveZone(settings.zones, address);
  if (!zone) return { ok: false, reason: "unknown" };
  if (!zone.deliverable) return { ok: false, reason: "undeliverable", zone };
  return { ok: true, zone, fee: zone.fee, remote: zone.remote };
}
