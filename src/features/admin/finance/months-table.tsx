import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { signedMNT } from "./finance-lines";
import type { MonthlyProfit } from "./queries";

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");
const name = (month: string) => month.slice(0, 7).replace("-", ".");
const HEAD = "whitespace-nowrap pb-2 pl-3 text-right font-medium";
const CELL = "whitespace-nowrap py-2 pl-3 text-right";

/** Revenue down to profit, month by month, newest first; months before the first sale are left out. */
export function MonthsTable({ months }: { months: MonthlyProfit[] }) {
  const last = months.findLastIndex((m) => m.revenue || m.cogs || m.operatingCosts);
  const rows = months.slice(0, last + 1);
  if (!rows.length) return <p className="text-sm text-muted-foreground">Одоогоор борлуулалт, зардал алга.</p>;
  const sum = (of: (m: MonthlyProfit) => number) => rows.reduce((total, m) => total + of(m), 0);
  const total = { revenue: sum((m) => m.revenue), cogs: sum((m) => m.cogs), costs: sum((m) => m.operatingCosts), profit: sum((m) => m.profit) };
  return (
    <>
      {/* A phone reads it month by month: a table would hide the profit past its edge. */}
      <ul className="text-sm tabular-nums sm:hidden">
        {rows.map((m) => (
          <li key={m.month} className="space-y-0.5 py-2">
            <div className="flex justify-between gap-3 font-medium">
              <span>{name(m.month)}</span>
              <span className={cn(m.profit < 0 && "text-danger")}>{signedMNT(m.profit)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Орлого {formatMNT(m.revenue)} · Өртөг {formatMNT(m.cogs)} · Зардал {formatMNT(m.operatingCosts)}
            </p>
          </li>
        ))}
        <li className="flex justify-between gap-3 pt-2 font-semibold">
          <span>Нийт ашиг</span>
          <span className={cn(total.profit < 0 && "text-danger")}>{signedMNT(total.profit)}</span>
        </li>
      </ul>
      <table className="w-full text-sm tabular-nums max-sm:hidden">
        <caption className="sr-only">Сар бүрийн орлого, зардал, ашиг</caption>
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="pb-2 text-left font-medium">
              Сар
            </th>
            <th scope="col" className={HEAD}>
              Орлого
            </th>
            <th scope="col" className={HEAD}>
              Барааны өртөг
            </th>
            <th scope="col" className={HEAD}>
              Зардал
            </th>
            <th scope="col" className={HEAD}>
              Ашиг
            </th>
            <th scope="col" className={HEAD}>
              Орлогоос
            </th>
            <th scope="col" className={cn(HEAD, "max-lg:hidden")} title="Зарагдсан ширхгийн хэд нь өртөгтэй вэ">
              Өртөг мэдэгдэх
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.month} className="even:bg-muted/40">
              <th scope="row" className="py-2 text-left font-medium">
                {name(m.month)}
              </th>
              <td className={CELL}>{formatMNT(m.revenue)}</td>
              <td className={CELL}>{formatMNT(m.cogs)}</td>
              <td className={CELL}>{formatMNT(m.operatingCosts)}</td>
              <td className={cn(CELL, "font-medium", m.profit < 0 && "text-danger")}>{signedMNT(m.profit)}</td>
              <td className={CELL}>{pct(m.profit, m.revenue)}</td>
              <td className={cn(CELL, "text-muted-foreground max-lg:hidden")}>{pct(m.itemsQtyCosted, m.itemsQty)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" className="py-2 text-left">
              Нийт
            </th>
            <td className={CELL}>{formatMNT(total.revenue)}</td>
            <td className={CELL}>{formatMNT(total.cogs)}</td>
            <td className={CELL}>{formatMNT(total.costs)}</td>
            <td className={cn(CELL, total.profit < 0 && "text-danger")}>{signedMNT(total.profit)}</td>
            <td className={CELL}>{pct(total.profit, total.revenue)}</td>
            <td className="max-lg:hidden" />
          </tr>
        </tfoot>
      </table>
    </>
  );
}
