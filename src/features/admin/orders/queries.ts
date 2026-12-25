import "server-only";
import { TZDate } from "@date-fns/tz";
import { addDays, format, startOfMonth } from "date-fns";
import { likeTerm } from "@/features/admin/like-term";
import { UB_TIMEZONE, ubToday } from "@/lib/delivery";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/domain";

/** Status tabs (Vonscent layout on Razor's statuses). `paid` is the «Бэлдэх захиалга» queue. */
export const ADMIN_ORDER_TABS = [
  { key: "all", label: "Бүгд" },
  { key: "pending_payment", label: "Төлбөр хүлээгдэж буй" },
  { key: "paid", label: "Бэлдэх захиалга" },
  { key: "processing", label: "Бэлтгэсэн" },
  { key: "shipped", label: "Хүргэлтэнд" },
  { key: "delivered", label: "Хүргэгдсэн" },
  { key: "cancelled", label: "Цуцлагдсан" },
  { key: "returned", label: "Буцаалт" },
] as const;
export type AdminOrderTab = (typeof ADMIN_ORDER_TABS)[number]["key"];

export const DATE_PRESETS = [
  { key: "today", label: "Өнөөдөр" },
  { key: "yesterday", label: "Өчигдөр" },
  { key: "7d", label: "7 хоног" },
  { key: "30d", label: "30 хоног" },
  { key: "month", label: "Энэ сар" },
] as const;

const SORTS = { number: "number", created: "created_at", deliver: "deliver_on", name: "customer_name", total: "total" } as const;
export type AdminOrderSort = keyof typeof SORTS;

export const PAGE_SIZE = 50;

export type AdminOrderFilters = {
  tab: AdminOrderTab;
  q: string;
  range: string; // preset key or ""
  from: string; // yyyy-MM-dd
  to: string;
  deliver: string; // yyyy-MM-dd or "pickup" (prep queue chip)
  sort: AdminOrderSort;
  dir: "asc" | "desc";
  page: number;
};

export type AdminOrderRow = {
  id: string;
  number: string;
  createdAt: string;
  deliverOn: string | null;
  deliveryMethod: string;
  customerName: string;
  phone: string;
  zone: string | null;
  total: number;
  status: OrderStatus;
  paid: boolean;
  guest: boolean;
};

/** The prep queue reads by delivery day, everything else newest first. */
export function defaultSort(tab: AdminOrderTab): { id: AdminOrderSort; dir: "asc" | "desc" } {
  return tab === "paid" ? { id: "deliver", dir: "asc" } : { id: "created", dir: "desc" };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseAdminOrderFilters(sp: Record<string, string | string[] | undefined>): AdminOrderFilters {
  const tabRaw = one(sp.status);
  const tab = (ADMIN_ORDER_TABS.find((t) => t.key === tabRaw)?.key ?? "all") as AdminOrderTab;
  const sortRaw = one(sp.sort);
  const sort = (Object.hasOwn(SORTS, sortRaw) ? sortRaw : defaultSort(tab).id) as AdminOrderSort;
  const dirRaw = one(sp.dir);
  const dir = dirRaw === "asc" || dirRaw === "desc" ? dirRaw : defaultSort(tab).dir;
  const day = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "");
  return {
    tab,
    q: one(sp.q).trim().slice(0, 60),
    range: DATE_PRESETS.some((p) => p.key === one(sp.range)) ? one(sp.range) : "",
    from: day(one(sp.from)),
    to: day(one(sp.to)),
    deliver: one(sp.deliver) === "pickup" ? "pickup" : day(one(sp.deliver)),
    sort,
    dir,
    page: Math.max(1, Math.min(1000, Number(one(sp.page)) || 1)),
  };
}

/** [from, to) instants in UB time for a preset or explicit day range. */
function createdRange(f: AdminOrderFilters): { gte?: string; lt?: string } {
  const tz = (day: string, h: number) => {
    const [y, m, d] = day.split("-").map(Number);
    return new TZDate(y, m - 1, d, h, 0, 0, 0, UB_TIMEZONE);
  };
  const at = (day: string) => new Date(tz(day, 0).getTime()).toISOString();
  const today = ubToday();
  const shift = (d: number) => format(addDays(tz(today, 12), d), "yyyy-MM-dd");
  switch (f.range) {
    case "today":
      return { gte: at(today), lt: at(shift(1)) };
    case "yesterday":
      return { gte: at(shift(-1)), lt: at(today) };
    case "7d":
      return { gte: at(shift(-6)) };
    case "30d":
      return { gte: at(shift(-29)) };
    case "month":
      return { gte: at(format(startOfMonth(tz(today, 12)), "yyyy-MM-dd")) };
  }
  const out: { gte?: string; lt?: string } = {};
  if (f.from) out.gte = at(f.from);
  if (f.to) out.lt = new Date(new Date(at(f.to)).getTime() + 86_400_000).toISOString();
  return out;
}

export async function listAdminOrders(f: AdminOrderFilters) {
  const supabase = await createClient();
  let q = supabase
    .from("orders")
    .select("id, number, created_at, deliver_on, delivery_method, customer_name, phone, ship_zone, total, status, paid_at, user_id", { count: "exact" })
    // Expired unpaid holds are noise: «Цуцлагдсан» means cancelled after payment.
    .or("status.neq.cancelled,paid_at.not.is.null");
  if (f.tab !== "all") q = q.eq("status", f.tab);
  if (f.deliver) q = f.deliver === "pickup" ? q.is("deliver_on", null) : q.eq("deliver_on", f.deliver);
  if (f.q) {
    const term = likeTerm(f.q);
    if (term) q = q.or(`number.ilike.%${term}%,customer_name.ilike.%${term}%,phone.ilike.%${term}%`);
  }
  const r = createdRange(f);
  if (r.gte) q = q.gte("created_at", r.gte);
  if (r.lt) q = q.lt("created_at", r.lt);
  const col = SORTS[f.sort];
  q = q
    .order(col, { ascending: f.dir === "asc", nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);

  const { data, count, error } = await q;
  if (error) console.error("listAdminOrders", error);
  const rows: AdminOrderRow[] = (data ?? []).map((o) => ({
    id: o.id,
    number: o.number,
    createdAt: o.created_at,
    deliverOn: o.deliver_on,
    deliveryMethod: o.delivery_method,
    customerName: o.customer_name,
    phone: o.phone,
    zone: o.ship_zone,
    total: o.total,
    status: o.status,
    paid: !!o.paid_at,
    guest: !o.user_id,
  }));
  return { rows, total: count ?? 0, error };
}

/** Counts for the tab badges and the prep queue's delivery-day chips. */
export async function adminOrderCounts() {
  const supabase = await createClient();
  const [{ count: toPrepare }, { data: prep }, { count: awaiting }] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid"),
    supabase.from("orders").select("deliver_on").eq("status", "paid").limit(2000),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending_payment"),
  ]);
  const byDay = new Map<string, number>();
  for (const r of prep ?? []) {
    const key = r.deliver_on ?? "pickup";
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  // Dates in order; "pickup" sorts after them.
  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  return { toPrepare: toPrepare ?? 0, awaiting: awaiting ?? 0, prepDays: days };
}
