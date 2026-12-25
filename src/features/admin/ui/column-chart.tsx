"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type ChartColumn = { key: string; label: string; value: number; /** Shown when pointed at: the value first, then what it belongs to. */ tip: [string, string] };

/**
 * One series over a few periods, as columns. Pointing at, tapping or tabbing
 * to a period (its whole slot, not only the bar) shows its figures; screen
 * readers get them as the slot's name.
 */
export function ColumnChart({ label, columns, className }: { label: string; columns: ChartColumn[]; className?: string }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...columns.map((c) => c.value));
  const shown = at === null ? null : columns[at];
  return (
    <div role="group" aria-label={label} className={cn("relative flex h-28", className)} onPointerLeave={() => setAt(null)}>
      {columns.map((c, i) => (
        <button
          key={c.key}
          type="button"
          // Safari gives a button the focus on a tap only when it is asked to.
          tabIndex={0}
          aria-label={`${c.tip[1]}: ${c.tip[0]}`}
          onPointerEnter={() => setAt(i)}
          onFocus={() => setAt(i)}
          onBlur={() => setAt(null)}
          className="flex min-w-0 flex-1 cursor-default flex-col items-center gap-1 rounded-sm outline-offset-0"
        >
          <span className="flex w-full flex-1 items-end justify-center border-b border-hairline px-0.5">
            <span
              className={cn("w-full max-w-5.5 rounded-t-[4px] bg-chart transition-opacity", at !== null && at !== i && "opacity-50")}
              style={{ height: c.value > 0 ? `max(3px, ${(c.value / max) * 100}%)` : 0 }}
            />
          </span>
          <span className="text-[11px] leading-4 tabular-nums text-muted-foreground">{c.label}</span>
        </button>
      ))}
      {shown && at !== null ? (
        <div
          aria-hidden
          className="pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-md bg-popover px-3 py-2 text-xs shadow-lift"
          // Hugs the side it is near, so it never leaves the card.
          style={at < columns.length / 2 ? { left: `${(at / columns.length) * 100}%` } : { right: `${((columns.length - 1 - at) / columns.length) * 100}%` }}
        >
          <p className="font-medium tabular-nums">{shown.tip[0]}</p>
          <p className="text-muted-foreground">{shown.tip[1]}</p>
        </div>
      ) : null}
    </div>
  );
}
