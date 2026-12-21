/**
 * Delivery days (ported from Vonscent's lib/time + delivery-blackout).
 *
 * The customer picks a day from tomorrow (plus the longest made-to-order lead
 * time in the cart) up to 14 days after that. Days the admin blocked in
 * settings.deliveryBlackout stay listed but disabled («Дотоод ажилтай»).
 * create_order() enforces the same rules.
 */
import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import { z } from "zod";

export const UB_TIMEZONE = "Asia/Ulaanbaatar";
export const MAX_PREORDER_DAYS = 14;
export const DELIVERY_BLACKOUT_KEY = "deliveryBlackout";
export const DELIVERY_BLACKOUT_LABEL = "Дотоод ажилтай";
export const DELIVERY_BLACKOUT_ADMIN_DAYS = 60;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isRealDay(day: string): boolean {
  if (!DAY_RE.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

export const deliveryBlackoutSchema = z.object({
  days: z.array(z.string().refine(isRealDay, "Өдөр буруу байна")).max(400),
});

export function normalizeBlackout(raw: unknown): string[] {
  const days = (raw as { days?: unknown } | null)?.days;
  if (!Array.isArray(days)) return [];
  return [...new Set(days.filter((d): d is string => typeof d === "string" && isRealDay(d)))].sort();
}

export function ubToday(now: Date = new Date()): string {
  return format(new TZDate(now.getTime(), UB_TIMEZONE), "yyyy-MM-dd");
}

export function ubDayFromNow(days: number, now: Date = new Date()): string {
  return format(addDays(new TZDate(now.getTime(), UB_TIMEZONE), days), "yyyy-MM-dd");
}

/** Selectable delivery days: tomorrow + lead time, for MAX_PREORDER_DAYS days. */
export function deliveryDayOptions(leadDays = 0, now: Date = new Date()): string[] {
  return Array.from({ length: MAX_PREORDER_DAYS }, (_, i) => ubDayFromNow(1 + leadDays + i, now));
}

const WEEKDAYS_MN = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
const WEEKDAYS_SHORT = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];

function dayDate(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new TZDate(y, m - 1, d, 12, 0, 0, 0, UB_TIMEZONE);
}

/** «12/03, Пүрэв» */
export function formatDayLabel(day: string): string {
  const date = dayDate(day);
  return `${format(date, "MM/dd")}, ${WEEKDAYS_MN[date.getDay()]}`;
}

/** «Маргааш (12/03, Пүрэв)» / «Өнөөдөр (…)» / «12/03, Пүрэв» */
export function formatDeliveryDay(day: string, now: Date = new Date()): string {
  const label = formatDayLabel(day);
  if (day === ubDayFromNow(1, now)) return `Маргааш (${label})`;
  if (day === ubToday(now)) return `Өнөөдөр (${label})`;
  return label;
}

/** «Маргааш (12/22, Да)» — compact, for admin chips. */
export function formatDayChip(day: string, now: Date = new Date()): string {
  const date = dayDate(day);
  const short = `${format(date, "MM/dd")}, ${WEEKDAYS_SHORT[date.getDay()]}`;
  if (day === ubDayFromNow(1, now)) return `Маргааш (${short})`;
  if (day === ubToday(now)) return `Өнөөдөр (${short})`;
  return short;
}
