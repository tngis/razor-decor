import "server-only";
import { TZDate } from "@date-fns/tz";
import { startOfDay, startOfMonth, subDays } from "date-fns";
import { getFinanceSummary, getSalesByVariant } from "@/features/admin/finance/queries";
import type { DateRange } from "@/features/admin/finance/range";
import { getScarcity } from "@/features/admin/products/queries";
import { stockState } from "@/features/admin/products/stock";
import { UB_TZ } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/domain";

const STATUSES: OrderStatus[] = ["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "returned"];
const LOW_STOCK_ROWS = 8;

/** Everything on the first page. A part that fails to load shows zero rather than taking the page down. */
export async function getDashboard() {
  const db = await createClient();
  const today = startOfDay(new TZDate(new Date(), UB_TZ));
  const end = new Date();
  const since = (start: Date) => ({ start: new Date(start.getTime()), end }) as DateRange;
  const count = (table: "orders" | "cnc_requests" | "return_requests") => db.from(table).select("id", { count: "exact", head: true });

  const [salesToday, salesMonth, salesTotal, byStatus, recent, cncNew, returnsNew, products, scarcity, sold] = await Promise.all([
    getFinanceSummary(db, since(today)),
    getFinanceSummary(db, since(startOfMonth(today))),
    getFinanceSummary(db, since(new Date(0))),
    Promise.all(
      STATUSES.map((s) => {
        const q = count("orders").eq("status", s);
        // As in the order list: unpaid orders that ran out of time are not «Цуцлагдсан».
        return s === "cancelled" ? q.not("paid_at", "is", null) : q;
      }),
    ),
    db
      .from("orders")
      .select("id, number, created_at, total, customer_name")
      .or("status.neq.cancelled,paid_at.not.is.null")
      .order("created_at", { ascending: false })
      .limit(8),
    count("cnc_requests").in("status", ["received", "quoting"]),
    count("return_requests").eq("status", "requested"),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_active", true),
    getScarcity(),
    getSalesByVariant(db, since(subDays(today, 29))),
  ]);

  const scarce = (scarcity ?? []).filter((p) => stockState(p.available) !== "ok");

  const sales = new Map<string, { id: string; name: string; qty: number; revenue: number }>();
  for (const r of sold.data ?? []) {
    if (!r.productId) continue;
    const p = sales.get(r.productId) ?? { id: r.productId, name: r.productName, qty: 0, revenue: 0 };
    sales.set(r.productId, { ...p, qty: p.qty + r.qty, revenue: p.revenue + r.revenue });
  }

  return {
    sales: { today: salesToday.data?.netSales ?? 0, month: salesMonth.data?.netSales ?? 0, total: salesTotal.data?.netSales ?? 0 },
    statusCounts: STATUSES.map((status, i) => ({ status, count: byStatus[i].count ?? 0 })),
    recent: recent.data ?? [],
    cncNew: cncNew.count ?? 0,
    returnsNew: returnsNew.count ?? 0,
    stock: {
      products: products.count ?? 0,
      low: scarce.filter((p) => stockState(p.available) === "low").length,
      out: scarce.filter((p) => stockState(p.available) === "out").length,
      scarce: scarce.slice(0, LOW_STOCK_ROWS),
      scarceTotal: scarce.length,
    },
    topSellers: [...sales.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 5),
  };
}
