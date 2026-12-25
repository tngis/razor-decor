import { TZDate } from "@date-fns/tz";
import { addMonths, format, startOfMonth } from "date-fns";
import { UB_TZ } from "@/lib/format";
import type { OrderStatus } from "@/types/domain";

export type SummaryOrder = { status: OrderStatus; total: number; created_at: string; paid_at: string | null };

/** Money that stayed with the shop: the same statuses admin_customers() sums up in the list. */
const KEPT = new Set<OrderStatus>(["paid", "processing", "shipped", "delivered"]);
export const isKept = (o: Pick<SummaryOrder, "status">) => KEPT.has(o.status);
/** Paid, then cancelled: the money goes back by hand. */
export const isRefundDue = (o: Pick<SummaryOrder, "status" | "paid_at">) => o.status === "cancelled" && !!o.paid_at;

export const DORMANT_DAYS = 90;

export type CustomerSegment = "none" | "new" | "repeat" | "dormant";
export const SEGMENT_LABEL: Record<CustomerSegment, string> = {
  none: "Захиалаагүй",
  new: "Шинэ",
  repeat: "Давтан захиалагч",
  dormant: `${DORMANT_DAYS}+ хоног идэвхгүй`,
};

export function summarizeCustomer(orders: readonly SummaryOrder[], now: Date) {
  const kept = orders.filter(isKept);
  const latest = (list: readonly SummaryOrder[]) => list.reduce<string | null>((max, o) => (max === null || o.created_at > max ? o.created_at : max), null);
  const lastPaid = latest(kept);
  const quiet = lastPaid ? (now.getTime() - new Date(lastPaid).getTime()) / 86_400_000 > DORMANT_DAYS : false;
  const segment: CustomerSegment = !lastPaid ? "none" : quiet ? "dormant" : kept.length > 1 ? "repeat" : "new";
  return {
    total: orders.length,
    paid: kept.length,
    unpaid: orders.filter((o) => o.status === "pending_payment").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    returned: orders.filter((o) => o.status === "returned").length,
    refundDue: orders.filter(isRefundDue).length,
    spend: kept.reduce((sum, o) => sum + o.total, 0),
    lastOrderAt: latest(orders),
    segment,
  };
}

export type CustomerSummary = ReturnType<typeof summarizeCustomer>;
export type MonthSpend = { key: string; month: number; total: number; orders: number };

/** What the customer bought in each of the last months, by Ulaanbaatar's calendar, quiet months included. */
export function monthlySpend(orders: readonly SummaryOrder[], now: Date, months = 12): MonthSpend[] {
  const month = (value: Date) => startOfMonth(new TZDate(value, UB_TZ));
  const out = Array.from({ length: months }, (_, i): MonthSpend => {
    const start = addMonths(month(now), i - months + 1);
    return { key: format(start, "yyyy.MM"), month: start.getMonth() + 1, total: 0, orders: 0 };
  });
  const byKey = new Map(out.map((m) => [m.key, m]));
  for (const o of orders) {
    const m = isKept(o) ? byKey.get(format(month(new Date(o.created_at)), "yyyy.MM")) : undefined;
    if (!m) continue;
    m.total += o.total;
    m.orders += 1;
  }
  return out;
}
