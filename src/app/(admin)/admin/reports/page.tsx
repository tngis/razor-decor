import { Download } from "lucide-react";
import Link from "next/link";
import { FinanceLines } from "@/features/admin/finance/finance-lines";
import { getCncFunnel, getFinanceSummary, getProfitSummary, getSalesByCategory, getSalesByDay, getSalesByVariant, getTopCustomers } from "@/features/admin/finance/queries";
import { RANGE_PRESETS, rangeLabel, rangeQuery, resolveRange } from "@/features/admin/finance/range";
import type { ReportKey } from "@/features/admin/finance/report-csv";
import { ShareBar, TopCustomersTable, VariantSalesTable } from "@/features/admin/finance/report-tables";
import { SalesChart, SalesTable, salesSeries } from "@/features/admin/finance/sales-series";
import { getScarcity } from "@/features/admin/products/queries";
import { LOW_STOCK_THRESHOLD, STOCK_LABEL, STOCK_TONE, stockState } from "@/features/admin/products/stock";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { DateRangeFilter } from "@/features/admin/ui/date-range-filter";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Stat } from "@/features/admin/ui/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader } from "@/features/admin/ui/table";
import { CNC_FLOW, CNC_STATUS_LABEL } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Тайлан" };

const TOP = 10;
const EXPORTS: { report: ReportKey; label: string }[] = [
  { report: "days", label: "Борлуулалт" },
  { report: "variants", label: "Бараа" },
  { report: "categories", label: "Ангилал" },
  { report: "customers", label: "Харилцагч" },
  { report: "cnc", label: "CNC" },
];

export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireRole(["operator", "super_admin"]);
  const range = resolveRange(await searchParams);
  const query = rangeQuery(range);
  const summary = rangeLabel(range);
  const db = await createClient();
  const [finance, profit, variants, categories, days, customers, cnc, scarcity] = await Promise.all([
    getFinanceSummary(db, range),
    getProfitSummary(db, range),
    getSalesByVariant(db, range),
    getSalesByCategory(db, range),
    getSalesByDay(db, range),
    getTopCustomers(db, range, 50),
    getCncFunnel(db, range),
    getScarcity(),
  ]);

  const products = new Map<string, { id: string | null; name: string; qty: number; revenue: number }>();
  for (const v of variants.data ?? []) {
    const key = v.productId ?? v.productName;
    const p = products.get(key) ?? { id: v.productId, name: v.productName, qty: 0, revenue: 0 };
    products.set(key, { ...p, qty: p.qty + v.qty, revenue: p.revenue + v.revenue });
  }
  const topProducts = [...products.values()].sort((a, b) => b.revenue - a.revenue).slice(0, TOP);
  const byCategory = [...(categories.data ?? [])].sort((a, b) => b.revenue - a.revenue);
  const step = (s: (typeof CNC_FLOW)[number]) => (CNC_FLOW.includes(s) ? CNC_FLOW.indexOf(s) : CNC_FLOW.length);
  const cncRows = [...(cnc.data ?? [])].sort((a, b) => step(a.status) - step(b.status));
  const cncTotal = cncRows.find((r) => r.status === "received")?.reached ?? 0;
  const series = days.data ? salesSeries(days.data) : null;
  const sold = days.data?.some((d) => d.orderCount || d.cncRevenue);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Тайлан"
        description={`${summary}, төлөгдсөн захиалгаар`}
        actions={EXPORTS.map((e) => (
          <Button key={e.report} asChild variant="secondary" size="sm">
            <a href={`/api/admin/reports/${e.report}?${query}`} download>
              <Download aria-hidden /> {e.label} CSV
            </a>
          </Button>
        ))}
      />

      <Card className="p-3">
        <DateRangeFilter basePath="/admin/reports" param="preset" presets={RANGE_PRESETS} active={range.preset === "custom" ? "" : range.preset} from={range.from} to={range.to} />
      </Card>

      {finance.data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat value={formatMNT(finance.data.netSales)} label="Цэвэр борлуулалт (хүргэлт орсон, оноо хассан)" />
            <Stat value={profit.data ? formatMNT(profit.data.profit) : "—"} label="Ашиг" bad={!!profit.data && profit.data.profit < 0} />
            <Stat value={finance.data.orderCount} label="Төлсөн захиалга" />
            <Stat value={formatMNT(finance.data.cncPaidRevenue)} label="CNC орлого" />
          </div>
          <Card className="p-5">
            <h2 className="mb-4 font-medium">Борлуулалт ба ашгийн задаргаа</h2>
            <FinanceLines summary={finance.data} profit={profit.data} caption={`Борлуулалт ба ашгийн задаргаа, ${summary}`} />
            {profit.error ? <Failed className="mt-3">{profit.error}</Failed> : null}
          </Card>
        </>
      ) : (
        <Failed>{finance.error}</Failed>
      )}

      <Card className="p-5">
        <h2 className="mb-4 font-medium">{series?.by === "month" ? "Сар бүрийн борлуулалт" : "Өдөр бүрийн борлуулалт"}</h2>
        {!series ? (
          <Failed>{days.error}</Failed>
        ) : !sold ? (
          <Nothing>Энэ хугацаанд төлөгдсөн захиалга алга.</Nothing>
        ) : (
          <>
            <SalesChart {...series} />
            <SalesTable {...series} caption={`Борлуулалт, ${summary}`} />
          </>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 font-medium">
          Хамгийн бага үлдэгдэлтэй <span className="text-xs font-normal text-muted-foreground">(одоогийн байдлаар)</span>
        </h2>
        {scarcity ? <LowestStock products={scarcity.slice(0, TOP)} /> : <Failed>Үлдэгдлийг ачаалж чадсангүй.</Failed>}
      </Card>

      {/* `grid-cols-1` is minmax(0,1fr): without it a long name widens its column past a phone's edge. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 font-medium">
            Эрэлттэй бараа <span className="text-xs font-normal text-muted-foreground">(барааны дүнгээр)</span>
          </h2>
          {variants.error ? <Failed>{variants.error}</Failed> : <Ranking rows={topProducts.map((p) => ({ key: p.id ?? p.name, name: p.name, href: p.id ? `/admin/products/${p.id}` : undefined, qty: p.qty, revenue: p.revenue }))} />}
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-medium">
            Эрэлттэй ангилал <span className="text-xs font-normal text-muted-foreground">(барааны дүнгээр)</span>
          </h2>
          {categories.error ? <Failed>{categories.error}</Failed> : <Ranking rows={byCategory.map((c) => ({ key: c.categoryId ?? "none", name: c.categoryName, qty: c.qty, orders: c.orderCount, revenue: c.revenue }))} />}
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Хувилбар бүрээр</h2>
        {variants.error ? <Failed>{variants.error}</Failed> : variants.data?.length ? <VariantSalesTable rows={variants.data} /> : <Card className="p-5"><Nothing /></Card>}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-medium">Шилдэг харилцагчид</h2>
          <p className="text-xs text-muted-foreground">Утасны дугаараар нэгтгэсэн, зочин захиалга орсон. Эхний 50.</p>
        </div>
        {customers.error ? <Failed>{customers.error}</Failed> : customers.data?.length ? <TopCustomersTable rows={customers.data} /> : <Card className="p-5"><Nothing /></Card>}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-medium">CNC хүсэлтийн шат</h2>
          <p className="text-xs text-muted-foreground">Энэ хугацаанд ирсэн хүсэлтээс тухайн шатанд хүрсэн нь, одоо тэнд байгаа нь.</p>
        </div>
        {cnc.error ? (
          <Failed>{cnc.error}</Failed>
        ) : cncTotal === 0 ? (
          <Card className="p-5">
            <Nothing>Энэ хугацаанд CNC хүсэлт ирээгүй.</Nothing>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Төлөв</TableHead>
                  <TableHead className="text-right">Хүрсэн</TableHead>
                  <TableHead className="text-right max-sm:hidden">Хувь</TableHead>
                  <TableHead className="text-right">Одоо энд</TableHead>
                  <TableHead className="text-right max-sm:hidden">Саналын дүн</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {cncRows.map((r) => (
                  <tr key={r.status}>
                    <TableCell>
                      <span className="font-medium">{CNC_STATUS_LABEL[r.status] ?? r.status}</span>
                      {r.quoteTotal ? <span className="block text-xs tabular-nums text-muted-foreground sm:hidden">Санал {formatMNT(r.quoteTotal)}</span> : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.reached}</TableCell>
                    <TableCell className="text-right tabular-nums max-sm:hidden">{Math.round((r.reached / cncTotal) * 100)}%</TableCell>
                    <TableCell className="text-right tabular-nums">{r.current}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums max-sm:hidden">{r.quoteTotal ? formatMNT(r.quoteTotal) : "—"}</TableCell>
                  </tr>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </section>
    </div>
  );
}

function Nothing({ children = "Өгөгдөл алга." }: { children?: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function Failed({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p role="alert" className={cn("text-sm text-danger", className)}>
      {children}
    </p>
  );
}

function Ranking({ rows }: { rows: { key: string; name: string; href?: string; qty: number; orders?: number; revenue: number }[] }) {
  if (!rows.length) return <Nothing />;
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((r) => (
        <li key={r.key} className="flex justify-between gap-3">
          <span className="min-w-0">
            {r.href ? (
              <Link href={r.href} className="underline-offset-4 hover:underline">
                {r.name}
              </Link>
            ) : (
              r.name
            )}{" "}
            <span className="text-muted-foreground">
              ×{r.qty}
              {r.orders ? ` · ${r.orders} захиалга` : ""}
            </span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">{formatMNT(r.revenue)}</span>
        </li>
      ))}
    </ul>
  );
}

function LowestStock({ products }: { products: { id: string; name: string; available: number }[] }) {
  if (!products.length) return <Nothing />;
  const max = Math.max(LOW_STOCK_THRESHOLD, ...products.map((p) => p.available));
  return (
    <ul className="grid grid-cols-1 gap-x-10 gap-y-3.5 lg:grid-cols-2">
      {products.map((p) => {
        const state = stockState(p.available);
        return (
          <li key={p.id} className="min-w-0">
            <div className="flex items-start gap-2 text-sm">
              {/* Straight to the row that can fix it. */}
              <Link href={`/admin/products?q=${encodeURIComponent(p.name)}`} className="line-clamp-2 min-w-0 flex-1 wrap-break-word underline-offset-4 hover:underline">
                {p.name}
              </Link>
              {state === "ok" ? null : <Badge tone={STOCK_TONE[state]}>{STOCK_LABEL[state]}</Badge>}
              <span className="w-12 shrink-0 text-right font-medium tabular-nums">{Math.max(0, p.available)} ш</span>
            </div>
            <ShareBar share={p.available / max} className="mt-1.5" />
          </li>
        );
      })}
    </ul>
  );
}
