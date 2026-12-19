import { formatMNT } from "@/lib/format";

export type BarDatum = { key: string; label: string; value: number; detail?: string };

/**
 * Single-series bar chart in plain divs (no chart library installed).
 * Hover/focus a bar to see its value; the table below the chart is the accessible view.
 */
export function BarChart({ data, height = 200, ariaLabel }: { data: BarDatum[]; height?: number; ariaLabel: string }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  const labelEvery = Math.max(1, Math.ceil(data.length / 10));
  return (
    <figure className="flex flex-col gap-2" aria-label={ariaLabel}>
      <div className="flex items-baseline justify-between text-xs text-muted-foreground">
        <span>Дээд: {formatMNT(max)}</span>
      </div>
      <div className="relative flex items-end gap-[2px] border-b border-border-strong" style={{ height }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
        {data.map((d) => {
          const pct = max > 0 ? (d.value / max) * 100 : 0;
          return (
            <div key={d.key} className="group relative flex h-full min-w-0 flex-1 items-end" tabIndex={0} aria-label={`${d.label}: ${formatMNT(d.value)}`}>
              <div
                className="w-full rounded-t-[4px] bg-foreground/80 transition-colors group-hover:bg-foreground group-focus:bg-foreground"
                style={{ height: `${pct}%`, minHeight: d.value > 0 ? 2 : 0 }}
              />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-2 py-1 text-xs text-background group-hover:block group-focus:block">
                <div className="font-semibold">{d.label}</div>
                <div>{formatMNT(d.value)}</div>
                {d.detail ? <div className="opacity-80">{d.detail}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-[2px] text-[11px] text-muted-foreground" aria-hidden="true">
        {data.map((d, i) => (
          <div key={d.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {i % labelEvery === 0 ? d.label : ""}
          </div>
        ))}
      </div>
    </figure>
  );
}
