import { TZDate } from "@date-fns/tz";
import { startOfDay } from "date-fns";
import Link from "next/link";
import { UB_TZ, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Хянах самбар" };

export default async function AdminHome() {
  const supabase = await createClient();
  const today = startOfDay(new TZDate(new Date(), UB_TZ)).toISOString();
  const [paidToday, toProcess, pendingPay, cncNew] = await Promise.all([
    supabase.from("orders").select("total").gte("paid_at", today),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending_payment"),
    supabase.from("cnc_requests").select("id", { count: "exact", head: true }).in("status", ["received", "quoting"]),
  ]);
  const revenue = (paidToday.data ?? []).reduce((s, o) => s + o.total, 0);
  const cards = [
    { label: "Өнөөдрийн борлуулалт", value: formatMNT(revenue), sub: `${paidToday.data?.length ?? 0} захиалга`, href: "/admin/orders?status=paid" },
    { label: "Бэлтгэх захиалга", value: String(toProcess.count ?? 0), sub: "Төлөгдсөн, бэлтгээгүй", href: "/admin/orders?status=paid" },
    { label: "Төлбөр хүлээж буй", value: String(pendingPay.count ?? 0), sub: "30 минутын дараа цуцлагдана", href: "/admin/orders?status=pending_payment" },
    { label: "CNC үнэ тооцох", value: String(cncNew.count ?? 0), sub: "Шинэ хүсэлт", href: "/admin/cnc" },
  ];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Хянах самбар</h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="flex flex-col gap-1 rounded border p-5 hover:border-foreground">
            <span className="text-sm text-muted-foreground">{c.label}</span>
            <span className="font-display text-3xl font-bold">{c.value}</span>
            <span className="text-xs text-muted-foreground">{c.sub}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
