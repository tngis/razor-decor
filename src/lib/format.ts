import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const UB_TZ = "Asia/Ulaanbaatar";

const mnt = new Intl.NumberFormat("mn-MN", { maximumFractionDigits: 0 });

/** 120000 -> "120,000₮" */
export function formatMNT(amount: number): string {
  return `${mnt.format(Math.round(amount)).replace(/\s/g, ",")}₮`;
}

/** Date/time shown in Ulaanbaatar time regardless of server/browser TZ. */
export function formatDate(value: string | Date, pattern = "yyyy.MM.dd"): string {
  return format(new TZDate(new Date(value), UB_TZ), pattern);
}

export function formatDateTime(value: string | Date): string {
  return formatDate(value, "yyyy.MM.dd HH:mm");
}
