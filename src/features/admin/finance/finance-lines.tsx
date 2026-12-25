import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FinanceSummary, ProfitSummary } from "./queries";

/** With a real minus sign in front of what is taken off. */
export const signedMNT = (v: number) => (v < 0 ? `−${formatMNT(-v)}` : formatMNT(v || 0)); // `|| 0`: -0 would be written «-0₮»

type Line = { label: string; amount: number; total?: boolean };

/** From the goods sold down to the profit, one line at a time. */
export function FinanceLines({ summary: s, profit: p, caption }: { summary: FinanceSummary; profit: ProfitSummary | null; caption: string }) {
  const lines: Line[] = [
    { label: "Барааны нийт дүн", amount: s.grossSales },
    { label: "Хүргэлтийн төлбөр", amount: s.deliveryFees },
    { label: "Оноогоор төлсөн", amount: -s.pointsDiscounts },
    { label: "Цэвэр борлуулалт", amount: s.netSales, total: true },
    { label: "CNC орлого", amount: s.cncPaidRevenue },
    { label: "Нийт орлого", amount: s.netSales + s.cncPaidRevenue, total: true },
    ...(p
      ? [
          { label: "Борлуулсан барааны өртөг", amount: -p.cogs },
          { label: "Нийт ашиг (өртөг хассан)", amount: p.grossProfit, total: true },
          { label: "Үйл ажиллагааны зардал", amount: -p.operatingCosts },
          { label: p.revenue > 0 ? `Ашиг (орлогын ${Math.round((p.profit / p.revenue) * 100)}%)` : "Ашиг", amount: p.profit, total: true },
        ]
      : []),
  ];
  return (
    <div className="space-y-3">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <tbody>
          {lines.map((line) => (
            <tr key={line.label}>
              <th scope="row" className={cn("py-1.5 text-left", line.total ? "font-medium" : "font-normal text-muted-foreground")}>
                {line.label}
              </th>
              <td className={cn("py-1.5 text-right tabular-nums", line.total && "font-semibold", line.total && line.amount < 0 && "text-danger")}>{signedMNT(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="space-y-1 text-xs text-muted-foreground">
        <li>Барааны өртөг нь хувилбарын одоогийн өртгөөр бодогдоно. Өртөггүй бараа 0₮-өөр орох тул бодит ашиг үүнээс бага байж болно.</li>
        {s.cancelledPaidCount ? (
          <li>
            Төлөгдөөд цуцлагдсан {s.cancelledPaidCount} захиалга ({formatMNT(s.cancelledPaidAmount)}) борлуулалтад ороогүй, мөнгийг нь буцаан олгоно.
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** A label and its figure on one line, in a card. */
export function FigureRows({ rows, className }: { rows: { label: React.ReactNode; detail?: React.ReactNode; value: React.ReactNode; tone?: "danger" | "warning" }[]; className?: string }) {
  return (
    <ul className={cn("space-y-1.5 text-sm", className)}>
      {rows.map((r, i) => (
        <li key={i} className="flex justify-between gap-3">
          <span className="min-w-0 text-muted-foreground">
            {r.label}
            {r.detail ? <span className="block text-xs">{r.detail}</span> : null}
          </span>
          <span className={cn("shrink-0 text-right tabular-nums", r.tone === "danger" && "text-danger", r.tone === "warning" && "text-warning")}>{r.value}</span>
        </li>
      ))}
    </ul>
  );
}
