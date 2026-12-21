/**
 * Shipping address shape shared by checkout, the address book and order views.
 * `city` = аймаг or «Улаанбаатар», `district` = сум/дүүрэг, `khoroo` = number.
 * Countryside (remote zone) parcels travel by bus, so `detail` is optional there
 * and the order note carries the pickup point («Унаа явах газар»).
 */
import { formatKhoroo } from "@/lib/geo/locations";

export type ShipAddress = { city: string; district: string; khoroo: number | null; detail: string };

/** Order snapshot in orders.shipping_address (new + legacy shapes). */
export type StoredShipping = {
  city?: string;
  district?: string;
  khoroo?: number | null;
  detail?: string;
  remote?: boolean;
  pickup?: boolean;
  /** legacy (before 000021) */
  province?: string;
  note?: string;
};

/** «Улаанбаатар, Баянгол, 12-р хороо, 45-р байр 12 тоот» */
export function formatAddress(a: Partial<ShipAddress> & StoredShipping): string {
  if (a.pickup) return "Очиж авна";
  const parts = [a.city ?? a.province, a.district, a.khoroo ? formatKhoroo(a.khoroo) : null, a.detail];
  return parts.filter((x) => x && String(x).trim()).join(", ");
}

/** Short title for an address card: «Баянгол, 12-р хороо» / «Дархан-Уул, Дархан». */
export function addressTitle(a: Partial<ShipAddress>): string {
  return [a.city === "Улаанбаатар" ? null : a.city, a.district, a.khoroo ? formatKhoroo(a.khoroo) : null].filter(Boolean).join(", ");
}

export function sameAddress(a: ShipAddress, b: ShipAddress): boolean {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  return a.city === b.city && a.district === b.district && (a.khoroo ?? null) === (b.khoroo ?? null) && norm(a.detail) === norm(b.detail);
}
