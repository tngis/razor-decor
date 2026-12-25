import { ColumnChart } from "@/features/admin/ui/column-chart";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CustomerSummary, MonthSpend } from "./summary";

/** The number first, what it is under it. `lead` is the one figure that matters most. */
export function Figure({ label, value, hint, lead }: { label: string; value: React.ReactNode; hint?: React.ReactNode; lead?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col", lead && "col-span-2")}>
      <dt className="order-2 mt-1 text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("order-1 font-semibold tracking-tight", lead ? "text-3xl sm:text-4xl" : "text-2xl")}>{value}</dd>
      {hint ? <dd className="order-3 mt-1 text-xs tabular-nums text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

/** «6 / 10» and, when not every order was paid, what the others are. */
export function OrdersFigure({ summary: s }: { summary: CustomerSummary }) {
  const parts = [
    { key: "paid", n: s.paid, label: "төлсөн", bar: "bg-foreground" },
    { key: "unpaid", n: s.unpaid, label: "төлөөгүй", bar: "bg-warning" },
    { key: "cancelled", n: s.cancelled, label: "цуцалсан", bar: "bg-danger/70" },
    { key: "returned", n: s.returned, label: "буцаасан", bar: "bg-hairline-strong" },
  ].filter((p) => p.n > 0);
  return (
    <Figure
      label="Төлсөн захиалга"
      value={
        <>
          {s.paid}
          {s.total > s.paid ? <span className="text-base font-normal text-muted-foreground"> / {s.total}</span> : null}
        </>
      }
      hint={
        s.total > s.paid ? (
          <>
            <span aria-hidden className="mb-1.5 mt-1 flex h-1.5 w-full max-w-36 gap-0.5 overflow-hidden rounded-full">
              {parts.map((p) => (
                <span key={p.key} className={p.bar} style={{ flexGrow: p.n }} />
              ))}
            </span>
            {parts
              .filter((p) => p.key !== "paid")
              .map((p) => `${p.n} ${p.label}`)
              .join(" · ")}
          </>
        ) : null
      }
    />
  );
}

/** The last twelve months: a customer who comes back shows here, not in the total. */
export function SpendRhythm({ months }: { months: MonthSpend[] }) {
  const active = months.filter((m) => m.orders > 0).length;
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        <span>Сүүлийн 12 сар</span>
        {active > 0 ? <span>{active} сард худалдан авсан</span> : null}
      </figcaption>
      {active > 0 ? (
        <ColumnChart
          label="Сүүлийн 12 сарын худалдан авалт"
          columns={months.map((m) => ({ key: m.key, label: String(m.month), value: m.total, tip: [formatMNT(m.total), `${m.key} · ${m.orders} захиалга`] }))}
        />
      ) : (
        <p className="flex h-28 items-center justify-center rounded-md bg-secondary/40 px-4 text-center text-sm text-muted-foreground">Сүүлийн 12 сард худалдан авалт алга</p>
      )}
    </figure>
  );
}
