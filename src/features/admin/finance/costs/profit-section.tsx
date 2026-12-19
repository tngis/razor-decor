import Link from "next/link";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonthlyProfit, ProfitSummary, ReportResult } from "../queries";

const pct = (v: number) => `${Math.round(v * 100)}%`;

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "danger" | "success" | "warning" }) {
  return (
    <div className="flex flex-col gap-1 rounded border p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "font-display text-2xl font-bold",
          tone === "danger" && "text-danger",
          tone === "warning" && "text-warning",
          tone === "success" && "text-success",
        )}
      >
        {value}
      </span>
      {sub ? <span className="text-xs text-muted-foreground">{sub}</span> : null}
    </div>
  );
}

function monthLabel(month: string) {
  const [y, m] = month.split("-");
  return `${y}.${m}`;
}

/** "Ашиг" block on /admin/finance: revenue − COGS − operating costs for the range + last 12 months. */
export function ProfitSection({ profit, monthly }: { profit: ReportResult<ProfitSummary>; monthly: ReportResult<MonthlyProfit[]> }) {
  const p = profit.data;
  const lowCoverage = p ? p.itemsQty > 0 && p.coverage < 0.9 : false;
  const margin = p && p.revenue > 0 ? p.profit / p.revenue : null;

  return (
    <section className="flex flex-col gap-4 rounded border p-4" aria-labelledby="profit-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="profit-heading" className="text-lg font-semibold">
          Ашиг
        </h2>
        <div className="flex gap-3 text-sm">
          <Link href="/admin/finance/costs" className="underline">
            Зардал бүртгэх
          </Link>
          <Link href="/admin/finance/costs/unit" className="underline">
            Барааны өртөг
          </Link>
        </div>
      </div>

      {profit.error ? <p className="text-danger">{profit.error}</p> : null}
      {p ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Нийт орлого" value={formatMNT(p.revenue)} sub={`Захиалга ${formatMNT(p.netSales)} + CNC ${formatMNT(p.cncRevenue)}`} />
            <Kpi
              label="Борлуулсан барааны өртөг"
              value={formatMNT(p.cogs)}
              sub={`Өртөг мэдэгдэх: ${p.itemsQtyCosted}/${p.itemsQty} ширхэг (${pct(p.coverage)})`}
              tone={lowCoverage ? "warning" : undefined}
            />
            <Kpi label="Үйл ажиллагааны зардал" value={formatMNT(p.operatingCosts)} sub={`${p.costsByCategory.reduce((s, c) => s + c.count, 0)} бичилт`} />
            <Kpi
              label="Тооцоолсон ашиг"
              value={formatMNT(p.profit)}
              sub={margin !== null ? `Ашгийн маржин ${pct(margin)} · Нийт ашиг ${formatMNT(p.grossProfit)}` : `Нийт ашиг ${formatMNT(p.grossProfit)}`}
              tone={p.profit < 0 ? "danger" : p.profit > 0 ? "success" : undefined}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Ашиг = (цэвэр борлуулалт + CNC орлого) − борлуулсан барааны өртөг − зардал. Өртөг нь хувилбарын одоогийн өртгөөр бодогдоно; өртөггүй
            бараа 0₮ өртөгтэй тооцогдох тул бодит ашиг үүнээс бага байж болно.
            {lowCoverage ? (
              <>
                {" "}
                <Link href="/admin/finance/costs/unit?missing=1" className="font-semibold text-foreground underline">
                  Өртөггүй барааг бөглөх
                </Link>
              </>
            ) : null}
          </p>
        </>
      ) : null}

      {monthly.data ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Сүүлийн 12 сар</h3>
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  {["Сар", "Орлого", "Өртөг", "Зардал", "Ашиг", "Маржин", "Өртөг мэдэгдэх"].map((h, i) => (
                    <th key={h} className={cn("whitespace-nowrap px-4 py-2 font-semibold", i > 0 && "text-right")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {monthly.data.map((m) => (
                  <tr key={m.month}>
                    <td className="whitespace-nowrap px-4 py-2">{monthLabel(m.month)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatMNT(m.revenue)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatMNT(m.cogs)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatMNT(m.operatingCosts)}</td>
                    <td className={cn("whitespace-nowrap px-4 py-2 text-right font-semibold tabular-nums", m.profit < 0 && "text-danger")}>{formatMNT(m.profit)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{m.revenue > 0 ? pct(m.profit / m.revenue) : "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {m.itemsQty > 0 ? pct(m.itemsQtyCosted / m.itemsQty) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/50 font-semibold">
                <tr>
                  <td className="px-4 py-2">Нийт</td>
                  {[
                    monthly.data.reduce((s, m) => s + m.revenue, 0),
                    monthly.data.reduce((s, m) => s + m.cogs, 0),
                    monthly.data.reduce((s, m) => s + m.operatingCosts, 0),
                    monthly.data.reduce((s, m) => s + m.profit, 0),
                  ].map((v, i) => (
                    <td key={i} className={cn("whitespace-nowrap px-4 py-2 text-right tabular-nums", i === 3 && v < 0 && "text-danger")}>
                      {formatMNT(v)}
                    </td>
                  ))}
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : monthly.error && !profit.error ? (
        <p className="text-danger">{monthly.error}</p>
      ) : null}
    </section>
  );
}
