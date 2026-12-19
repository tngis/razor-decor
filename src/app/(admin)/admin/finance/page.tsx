import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import { BarChart } from "@/features/admin/finance/bar-chart";
import { ProfitSection } from "@/features/admin/finance/costs/profit-section";
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, type PaymentStatus } from "@/features/admin/finance/labels";
import { getFinanceSummary, getProfitByMonth, getProfitSummary, getSalesByDay } from "@/features/admin/finance/queries";
import { RangePicker } from "@/features/admin/finance/range-picker";
import { firstParam, resolveRange } from "@/features/admin/finance/range";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Санхүү" };

const PAYMENT_STATUSES = Object.keys(PAYMENT_STATUS_LABEL) as PaymentStatus[];
const PAYMENTS_LIMIT = 200;

type PaymentRow = {
  id: string;
  provider: string;
  sender_invoice_no: string;
  invoice_id: string | null;
  provider_payment_id: string | null;
  amount: number;
  status: PaymentStatus;
  created_at: string;
  paid_at: string | null;
  order_id: string | null;
  cnc_request_id: string | null;
  orders: { number: string } | null;
  cnc_requests: { number: string } | null;
};

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "danger" | "warning" }) {
  return (
    <div className="flex flex-col gap-1 rounded border p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("font-display text-2xl font-bold", tone === "danger" && "text-danger", tone === "warning" && "text-warning")}>{value}</span>
      {sub ? <span className="text-xs text-muted-foreground">{sub}</span> : null}
    </div>
  );
}

export default async function AdminFinancePage({ searchParams }: PageProps<"/admin/finance">) {
  await requireRole(["operator", "super_admin"]);
  const params = await searchParams;
  const range = resolveRange(params);
  const ps = firstParam(params.pstatus);
  const pstatus = PAYMENT_STATUSES.includes(ps as PaymentStatus) ? (ps as PaymentStatus) : undefined;

  const supabase = await createClient();
  let pq = supabase
    .from("payments")
    .select(
      "id, provider, sender_invoice_no, invoice_id, provider_payment_id, amount, status, created_at, paid_at, order_id, cnc_request_id, orders(number), cnc_requests(number)",
      { count: "exact" },
    )
    .gte("created_at", range.start.toISOString())
    .lt("created_at", range.end.toISOString())
    .order("created_at", { ascending: false })
    .limit(PAYMENTS_LIMIT);
  if (pstatus) pq = pq.eq("status", pstatus);

  const [summary, daily, payments, profit, monthly] = await Promise.all([
    getFinanceSummary(supabase, range),
    getSalesByDay(supabase, range),
    pq,
    getProfitSummary(supabase, range),
    getProfitByMonth(supabase, 12),
  ]);
  const s = summary.data;
  const paymentRows = (payments.data ?? []) as unknown as PaymentRow[];
  const keep = { preset: range.preset, from: range.preset === "custom" ? range.from : undefined, to: range.preset === "custom" ? range.to : undefined };
  const statusHref = (st?: PaymentStatus) => `/admin/finance?${new URLSearchParams(Object.entries({ ...keep, pstatus: st }).filter((e): e is [string, string] => Boolean(e[1]))).toString()}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-bold">Санхүү</h1>
        <span className="text-sm text-muted-foreground">
          {range.from.replaceAll("-", ".")} – {range.to.replaceAll("-", ".")} · Улаанбаатарын цагаар
        </span>
      </div>
      <RangePicker basePath="/admin/finance" range={range} keep={{ pstatus }} />

      {summary.error ? <p className="rounded border border-danger p-4 text-danger">{summary.error}</p> : null}
      {s ? (
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Үзүүлэлт">
            <Kpi label="Цэвэр борлуулалт" value={formatMNT(s.netSales)} sub="Барааны дүн + хүргэлт − оноо" />
            <Kpi label="Нийт борлуулалт (бараа)" value={formatMNT(s.grossSales)} sub="Төлөгдсөн захиалгын барааны дүн" />
            <Kpi label="Хүргэлтийн төлбөр" value={formatMNT(s.deliveryFees)} />
            <Kpi label="Онооны хөнгөлөлт" value={formatMNT(s.pointsDiscounts)} sub="1 оноо = 1₮" />
            <Kpi label="Захиалгын тоо" value={String(s.orderCount)} sub="Төлөгдсөн, цуцлагдаагүй" />
            <Kpi label="Дундаж захиалга (AOV)" value={formatMNT(s.aov)} />
            <Kpi label="CNC орлого" value={formatMNT(s.cncPaidRevenue)} sub={`${s.cncPaidCount} төлбөр`} />
            <Kpi label="Нийт орлого (захиалга + CNC)" value={formatMNT(s.netSales + s.cncPaidRevenue)} />
            <Kpi label="Төлөгдөөд цуцлагдсан" value={formatMNT(s.cancelledPaidAmount)} sub={`${s.cancelledPaidCount} захиалга · буцаан олгох`} tone={s.cancelledPaidAmount ? "danger" : undefined} />
            <Kpi label="Буцаалт" value={formatMNT(s.returnedAmount)} sub={`${s.returnedCount} захиалга`} tone={s.returnedAmount ? "danger" : undefined} />
            <Kpi label="Төлбөр хүлээж буй" value={formatMNT(s.pendingPaymentAmount)} sub={`${s.pendingPaymentCount} захиалга`} tone={s.pendingPaymentAmount ? "warning" : undefined} />
            <Kpi label="Төлөгдөөгүй цуцлагдсан" value={String(s.cancelledUnpaidCount)} sub="Хугацаа дууссан / цуцалсан" />
          </section>
      ) : null}

      <ProfitSection profit={profit} monthly={monthly} />

      {daily.data ? (
        <section className="flex flex-col gap-3 rounded border p-4">
          <h2 className="text-lg font-semibold">Өдрийн цэвэр борлуулалт</h2>
          <BarChart
            ariaLabel="Өдрийн цэвэр борлуулалт"
            data={daily.data.map((d) => ({
              key: d.day,
              label: d.day.slice(5).replace("-", "."),
              value: d.netSales,
              detail: `${d.orderCount} захиалга${d.cncRevenue ? ` · CNC ${formatMNT(d.cncRevenue)}` : ""}`,
            }))}
          />
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground">Хүснэгтээр харах</summary>
            <div className="mt-2 max-h-80 overflow-auto rounded border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-left">
                  <tr>{["Өдөр", "Захиалга", "Цэвэр борлуулалт", "CNC"].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y">
                  {daily.data.map((d) => (
                    <tr key={d.day}>
                      <td className="px-4 py-2">{d.day.replaceAll("-", ".")}</td>
                      <td className="px-4 py-2">{d.orderCount}</td>
                      <td className="px-4 py-2">{formatMNT(d.netSales)}</td>
                      <td className="px-4 py-2">{formatMNT(d.cncRevenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Төлбөрүүд</h2>
          <span className="text-sm text-muted-foreground">
            {payments.count ?? paymentRows.length} төлбөр{(payments.count ?? 0) > PAYMENTS_LIMIT ? ` · сүүлийн ${PAYMENTS_LIMIT}-г харуулж байна` : ""}
          </span>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Төлбөрийн төлөв">
          {[undefined, ...PAYMENT_STATUSES].map((st) => (
            <Link key={st ?? "all"} href={statusHref(st)} className={cn("rounded-full border px-3 py-1.5 text-sm", pstatus === st ? "border-foreground bg-foreground text-background" : "border-border-strong")}>
              {st ? PAYMENT_STATUS_LABEL[st] : "Бүгд"}
            </Link>
          ))}
        </nav>
        {payments.error ? <p className="text-danger">Төлбөр ачаалахад алдаа гарлаа.</p> : null}
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>{["Огноо", "Холбоос", "Дүн", "Төлөв", "Төлсөн", "Provider", "Invoice", "Гүйлгээ ID"].map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {paymentRows.map((p) => (
                <tr key={p.id} className="hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(p.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {p.order_id ? (
                      <Link href={`/admin/orders/${p.order_id}`} className="font-semibold hover:underline">{p.orders?.number ?? "Захиалга"}</Link>
                    ) : p.cnc_request_id ? (
                      <Link href={`/admin/cnc/${p.cnc_request_id}`} className="font-semibold hover:underline">CNC {p.cnc_requests?.number ?? ""}</Link>
                    ) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{formatMNT(p.amount)}</td>
                  <td className="px-4 py-3"><Badge tone={PAYMENT_STATUS_TONE[p.status]}>{PAYMENT_STATUS_LABEL[p.status] ?? p.status}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3">{p.paid_at ? formatDateTime(p.paid_at) : "—"}</td>
                  <td className="px-4 py-3">{p.provider}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {p.sender_invoice_no}
                    {p.invoice_id ? <div className="text-muted-foreground">{p.invoice_id}</div> : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{p.provider_payment_id ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!paymentRows.length ? <p className="p-6 text-center text-muted-foreground">Төлбөр алга</p> : null}
        </div>
      </section>
    </div>
  );
}
