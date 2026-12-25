"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type LinePoint = {
  key: string;
  /** Under the axis: short. */
  label: string;
  value: number;
  /** Shown when pointed at: which period, then each figure and what it is. */
  tip: { title: string; figures: { label: string; value: string }[] };
};

/** «1.5 сая», «650 мянга»: amounts on an axis. */
export function compactMNT(v: number) {
  const short = (n: number) => String(Math.round(n * 100) / 100);
  if (v >= 1_000_000) return `${short(v / 1_000_000)} сая`;
  if (v >= 1_000) return `${short(v / 1_000)} мянга`;
  return String(v);
}

/** Zero and up to five round steps that reach the largest value. */
export function axisTicks(max: number) {
  if (max <= 0) return [0];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/**
 * One series of amounts over time, oldest first. Pointing at the chart (or the
 * arrow keys once it is focused) shows the nearest period's figures; the page
 * has the same numbers in a table for whoever cannot use either.
 */
export function LineChart({ label, points, className }: { label: string; points: LinePoint[]; className?: string }) {
  const [at, setAt] = useState<number | null>(null);
  const ticks = axisTicks(Math.max(0, ...points.map((p) => p.value)));
  const top = ticks[ticks.length - 1] || 1;
  const last = points.length - 1;
  const left = (i: number) => (last === 0 ? 50 : (i / last) * 100);
  const bottom = (v: number) => (v / top) * 100;
  const shown = at === null ? null : points[at];
  // Counted from the newest, which always has its label; a phone shows every other one.
  const every = Math.max(1, Math.ceil(points.length / 12));
  const labelled = (i: number, step: number) => (last - i) % step === 0;

  return (
    <div className={cn("flex h-72 gap-3 text-xs text-muted-foreground", className)}>
      <div aria-hidden className="relative mb-6 mt-2 w-16 shrink-0 tabular-nums">
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${bottom(t)}%` }}>
            {compactMNT(t)}
          </span>
        ))}
      </div>
      <div
        role="group"
        tabIndex={0}
        aria-label={`${label}. Сумтай товчоор хугацааг солино.`}
        className="relative mb-6 mr-3 mt-2 min-w-0 flex-1 rounded-sm outline-offset-8"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setAt(Math.min(last, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * last))));
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!step) return;
          e.preventDefault();
          setAt((i) => (i === null ? last : Math.min(last, Math.max(0, i + step))));
        }}
      >
        {ticks.map((t) => (
          <span key={t} aria-hidden className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-hairline-strong" : "bg-hairline")} style={{ bottom: `${bottom(t)}%` }} />
        ))}
        {shown && at !== null ? <span aria-hidden className="absolute inset-y-0 w-px bg-hairline-strong" style={{ left: `${left(at)}%` }} /> : null}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <polyline
            points={points.map((p, i) => `${left(i)},${100 - bottom(p.value)}`).join(" ")}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-chart"
          />
        </svg>
        {points.map((p, i) =>
          points.length <= 45 || i === at ? (
            <span
              key={p.key}
              aria-hidden
              className={cn("absolute -translate-x-1/2 translate-y-1/2 rounded-full bg-chart", i === at ? "size-2.5 ring-2 ring-card" : cn("size-1.5", points.length > 15 && "max-sm:hidden"))}
              style={{ left: `${left(i)}%`, bottom: `${bottom(p.value)}%` }}
            />
          ) : null,
        )}
        {points.map((p, i) =>
          labelled(i, every) ? (
            <span
              key={p.key}
              aria-hidden
              className={cn("absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap tabular-nums", !labelled(i, every * 3) && "max-sm:hidden")}
              style={{ left: `${left(i)}%` }}
            >
              {p.label}
            </span>
          ) : null,
        )}
        {shown && at !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-md bg-popover px-3 py-2 shadow-lift"
            // On the side with more room, clear of the point itself.
            style={at < points.length / 2 ? { left: `calc(${left(at)}% + 0.75rem)` } : { right: `calc(${100 - left(at)}% + 0.75rem)` }}
          >
            <p className="mb-1">{shown.tip.title}</p>
            {shown.tip.figures.map((f) => (
              <p key={f.label} className="flex justify-between gap-4">
                <span>{f.label}</span>
                <span className="font-medium tabular-nums text-foreground">{f.value}</span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
