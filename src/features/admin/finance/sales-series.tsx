import { LineChart } from "@/features/admin/ui/line-chart";
import { formatMNT } from "@/lib/format";
import type { DailySales } from "./queries";

const DAYS_SHOWN = 92;
const day = (d: string) => d.replaceAll("-", ".");

/** By day up to three months, by month over that: a year of days is only noise. */
export function salesSeries(days: DailySales[]): { by: "day" | "month"; rows: DailySales[] } {
  if (days.length <= DAYS_SHOWN) return { by: "day", rows: days };
  const months = new Map<string, DailySales>();
  for (const d of days) {
    const key = d.day.slice(0, 7);
    const m = months.get(key);
    months.set(key, {
      day: key,
      orderCount: (m?.orderCount ?? 0) + d.orderCount,
      itemsQty: (m?.itemsQty ?? 0) + d.itemsQty,
      grossSales: (m?.grossSales ?? 0) + d.grossSales,
      deliveryFees: (m?.deliveryFees ?? 0) + d.deliveryFees,
      pointsDiscounts: (m?.pointsDiscounts ?? 0) + d.pointsDiscounts,
      netSales: (m?.netSales ?? 0) + d.netSales,
      cncRevenue: (m?.cncRevenue ?? 0) + d.cncRevenue,
    });
  }
  return { by: "month", rows: [...months.values()] };
}

export function SalesChart({ rows, by }: { rows: DailySales[]; by: "day" | "month" }) {
  return (
    <LineChart
      label={by === "day" ? "Өдөр бүрийн цэвэр борлуулалт" : "Сар бүрийн цэвэр борлуулалт"}
      points={rows.map((r) => ({
        key: r.day,
        label: by === "day" ? r.day.slice(5).split("-").map(Number).join("/") : `${Number(r.day.slice(5))}-р сар`,
        value: r.netSales,
        tip: {
          title: day(r.day),
          figures: [
            { label: "Цэвэр борлуулалт", value: formatMNT(r.netSales) },
            { label: "Захиалга", value: String(r.orderCount) },
            ...(r.cncRevenue ? [{ label: "CNC орлого", value: formatMNT(r.cncRevenue) }] : []),
          ],
        },
      }))}
    />
  );
}

/** The chart's figures, newest first. Periods in which nothing was sold are left out. A phone gets the ones that matter most. */
export function SalesTable({ rows, by, caption }: { rows: DailySales[]; by: "day" | "month"; caption: string }) {
  const sold = rows.filter((r) => r.orderCount || r.cncRevenue).reverse();
  if (!sold.length) return null;
  const columns: { header: string; cell: (r: DailySales) => React.ReactNode; className?: string }[] = [
    { header: "Захиалга", cell: (r) => r.orderCount },
    { header: "Ширхэг", cell: (r) => r.itemsQty },
    { header: "Барааны дүн", cell: (r) => formatMNT(r.grossSales), className: "max-lg:hidden" },
    { header: "Хүргэлт", cell: (r) => formatMNT(r.deliveryFees), className: "max-lg:hidden" },
    { header: "Оноо", cell: (r) => formatMNT(r.pointsDiscounts), className: "max-lg:hidden" },
    { header: "CNC", cell: (r) => (r.cncRevenue ? formatMNT(r.cncRevenue) : "—"), className: "max-sm:hidden" },
    { header: "Цэвэр борлуулалт", cell: (r) => formatMNT(r.netSales), className: "font-medium" },
  ];
  return (
    <div className="relative mt-6 max-h-120 overflow-auto">
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="pb-2 text-left font-medium">
              {by === "day" ? "Өдөр" : "Сар"}
            </th>
            {columns.map((c) => (
              <th key={c.header} scope="col" className={`pb-2 pl-3 text-right font-medium ${c.className ?? ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sold.map((r) => (
            <tr key={r.day} className="even:bg-muted/40">
              <th scope="row" className="py-2 text-left font-medium">
                {day(r.day)}
              </th>
              {columns.map((c) => (
                <td key={c.header} className={`whitespace-nowrap py-2 pl-3 text-right ${c.className ?? ""}`}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
