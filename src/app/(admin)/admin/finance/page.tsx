import { ArrowRight, Calculator, Receipt, Wallet } from "lucide-react";
import Link from "next/link";
import { FigureRows, FinanceLines, signedMNT } from "@/features/admin/finance/finance-lines";
import { PAYMENT_STATUS_LABEL, type PaymentStatus } from "@/features/admin/finance/labels";
import { MonthsTable } from "@/features/admin/finance/months-table";
import { PaymentsTable, type PaymentRow } from "@/features/admin/finance/payments-table";
import { getFinanceSummary, getProfitByMonth, getProfitSummary, getSalesByDay } from "@/features/admin/finance/queries";
import { RANGE_PRESETS, firstParam, rangeLabel, rangeQuery, resolveRange } from "@/features/admin/finance/range";
import { SalesChart, salesSeries } from "@/features/admin/finance/sales-series";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { DateRangeFilter } from "@/features/admin/ui/date-range-filter";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip } from "@/features/admin/ui/filter-chip";
import { ScrollRow } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { Stat } from "@/features/admin/ui/stat";
import { requireRole } from "@/lib/auth";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Санхүү" };

const STATUSES = Object.keys(PAYMENT_STATUS_LABEL) as PaymentStatus[];
const PER_PAGE = 20;

export default async function AdminFinancePage({ searchParams }: PageProps<"/admin/finance">) {
  await requireRole(["operator", "super_admin"]);
  const params = await searchParams;
  const range = resolveRange(params);
  const label = rangeLabel(range);
  const status = STATUSES.find((s) => s === firstParam(params.pstatus));
  const page = Math.max(0, (Number.parseInt(firstParam(params.page) ?? "", 10) || 1) - 1);

  const db = await createClient();
  let paymentsQuery = db
    .from("payments")
    .select("id, provider, sender_invoice_no, invoice_id, provider_payment_id, amount, status, created_at, paid_at, order_id, cnc_request_id, orders(number), cnc_requests(number)", {
      count: "exact",
    })
    .gte("created_at", range.start.toISOString())
    .lt("created_at", range.end.toISOString())
    .order("created_at", { ascending: false })
    .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1);
  if (status) paymentsQuery = paymentsQuery.eq("status", status);

  const [summary, daily, payments, profit, monthly] = await Promise.all([
    getFinanceSummary(db, range),
    getSalesByDay(db, range),
    paymentsQuery,
    getProfitSummary(db, range),
    getProfitByMonth(db, 12),
  ]);
  const s = summary.data;
  const p = profit.data;
  const costs = p ? p.cogs + p.operatingCosts : 0;
  const custom = range.preset === "custom";
  const period = { preset: custom ? "" : range.preset, from: custom ? range.from : "", to: custom ? range.to : "" };
  const href = makeHref("/admin/finance", { ...period, pstatus: status });
  const rows = (payments.data ?? []).map((r): PaymentRow => {
    const order = r.orders as unknown as { number: string } | null;
    const cnc = r.cnc_requests as unknown as { number: string } | null;
    return {
      id: r.id,
      provider: r.provider,
      invoiceNo: r.sender_invoice_no,
      invoiceId: r.invoice_id,
      transactionId: r.provider_payment_id,
      amount: r.amount,
      status: r.status,
      createdAt: r.created_at,
      paidAt: r.paid_at,
      subject: r.order_id
        ? { label: order?.number ?? "Захиалга", href: `/admin/orders/${r.order_id}` }
        : r.cnc_request_id
          ? { label: `CNC ${cnc?.number ?? ""}`.trim(), href: `/admin/cnc/${r.cnc_request_id}` }
          : null,
    };
  });
  leaveEmptyPage(page, rows, payments.error, href());
  const series = daily.data ? salesSeries(daily.data) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Санхүү"
        description={`${label}, борлуулалтаас ашиг хүртэл`}
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/finance/costs">
                <Wallet aria-hidden /> Зардал
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/finance/costs/unit">
                <Calculator aria-hidden /> Барааны өртөг
              </Link>
            </Button>
          </>
        }
      />

      <Card className="p-3">
        <DateRangeFilter
          basePath="/admin/finance"
          param="preset"
          params={{ pstatus: status }}
          presets={RANGE_PRESETS}
          active={custom ? "" : range.preset}
          from={range.from}
          to={range.to}
        />
      </Card>

      {!s ? (
        <Card className="p-5 text-sm text-danger" role="alert">
          {summary.error}
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat value={formatMNT(s.netSales)} label="Борлуулалт" className="p-4 sm:p-5" />
            <Stat value={formatMNT(s.netSales + s.cncPaidRevenue)} label="Орлого (CNC орсон)" className="p-4 sm:p-5" />
            <Stat value={p ? formatMNT(costs) : "—"} label="Зардал" className="p-4 sm:p-5" />
            <Stat value={p ? signedMNT(p.profit) : "—"} label="Ашиг" bad={!!p && p.profit < 0} className="p-4 sm:p-5" />
          </div>

          {p && p.itemsQty > p.itemsQtyCosted ? (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warning/10 p-4 text-sm">
              <p>
                <span className="font-medium">Өртөггүй зарагдсан бараа {p.itemsQty - p.itemsQtyCosted} ширхэг.</span>{" "}
                <span className="text-muted-foreground">Барааны өртөг дутуу тул ашиг хэт өндөр гарсан байж болно.</span>
              </p>
              <Button asChild variant="secondary" size="sm">
                <Link href="/admin/finance/costs/unit?missing=1">Өртгийг нь оруулах</Link>
              </Button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="space-y-3 p-5">
              <h2 className="font-medium">Ашиг-алдагдлын задаргаа</h2>
              <FinanceLines summary={s} profit={p} caption={`Ашиг-алдагдал, ${label}`} />
            </Card>
            <div className="space-y-6">
              {p ? (
                <Card className="space-y-4 p-5">
                  <h2 className="font-medium">Зардлын бүтэц</h2>
                  <CostGroup
                    title="Барааны өртөг"
                    total={p.cogs}
                    rows={[{ label: "Борлуулсан барааны өртөг", detail: `${p.itemsQtyCosted}/${p.itemsQty} ширхгийнх нь мэдэгдэж байгаа`, value: formatMNT(p.cogs) }]}
                  />
                  <CostGroup
                    title="Үйл ажиллагааны зардал"
                    total={p.operatingCosts}
                    rows={
                      p.costsByCategory.length
                        ? p.costsByCategory.map((c) => ({ label: `${c.name} (${c.count})`, value: formatMNT(c.amount) }))
                        : [{ label: "Энэ хугацаанд зардал бүртгээгүй байна.", value: "" }]
                    }
                  />
                </Card>
              ) : null}
              <Card className="space-y-3 p-5">
                <h2 className="font-medium">Захиалга ба буцаалт</h2>
                <FigureRows
                  rows={[
                    { label: "Төлсөн захиалга", value: s.orderCount },
                    { label: "Дундаж захиалга", value: formatMNT(s.aov) },
                    { label: "CNC төлбөр", value: s.cncPaidCount },
                    { label: `Төлбөр хүлээж буй (${s.pendingPaymentCount})`, value: formatMNT(s.pendingPaymentAmount), tone: s.pendingPaymentAmount ? "warning" : undefined },
                    { label: `Төлөгдөөд цуцлагдсан (${s.cancelledPaidCount})`, value: formatMNT(s.cancelledPaidAmount), tone: s.cancelledPaidAmount ? "danger" : undefined },
                    { label: `Буцаалт (${s.returnedCount})`, value: formatMNT(s.returnedAmount), tone: s.returnedAmount ? "danger" : undefined },
                    { label: "Төлөгдөөгүй цуцлагдсан", value: s.cancelledUnpaidCount },
                  ]}
                />
              </Card>
            </div>
          </div>
        </>
      )}
      {(profit.error ?? monthly.error) ? (
        <Card className="p-5 text-sm text-danger" role="alert">
          {profit.error ?? monthly.error}
        </Card>
      ) : null}

      {series ? (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-medium">{series.by === "month" ? "Сар бүрийн борлуулалт" : "Өдөр бүрийн борлуулалт"}</h2>
            <Link href={`/admin/reports?${rangeQuery(range)}`} className="-my-2 flex min-h-11 items-center gap-1 text-sm underline-offset-4 hover:underline md:min-h-9">
              Тайлан <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <SalesChart {...series} />
        </Card>
      ) : null}

      {monthly.data ? (
        <Card className="space-y-3 p-5">
          <h2 className="font-medium">
            Сүүлийн сарууд <span className="text-xs font-normal text-muted-foreground">(12 сар хүртэл)</span>
          </h2>
          <MonthsTable months={monthly.data} />
        </Card>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-medium">Төлбөрүүд</h2>
        <ScrollRow label="Төлбөрийн төлвөөр шүүх" className="-mx-4 px-4 md:mx-0 md:px-0">
          <div className="flex w-max gap-1.5">
            <FilterChip label="Бүгд" href={href({ pstatus: "" })} active={!status} />
            {STATUSES.map((st) => (
              <FilterChip key={st} label={PAYMENT_STATUS_LABEL[st]} href={href({ pstatus: st })} active={status === st} />
            ))}
          </div>
        </ScrollRow>
        {payments.error ? (
          <Card className="p-5 text-sm text-danger" role="alert">
            Төлбөр ачаалахад алдаа гарлаа.
          </Card>
        ) : rows.length === 0 ? (
          <EmptyState icon={Receipt} size="sm" title={status ? "Ийм төлөвтэй төлбөр алга" : "Төлбөр алга"} description="Өөр хугацаа эсвэл төлөв сонгоод үзнэ үү." />
        ) : (
          <>
            <PaymentsTable rows={rows} />
            <Pager page={page} perPage={PER_PAGE} total={payments.count ?? rows.length} href={(to) => href({ page: to > 0 ? String(to + 1) : "" })} scroll={false} />
          </>
        )}
      </section>
    </div>
  );
}

function CostGroup({ title, total, rows }: { title: string; total: number; rows: React.ComponentProps<typeof FigureRows>["rows"] }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium">{title}</h3>
        <span className="font-semibold tabular-nums">{formatMNT(total)}</span>
      </div>
      <FigureRows rows={rows} className="space-y-1" />
    </div>
  );
}
