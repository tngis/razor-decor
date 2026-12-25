"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** The week starts on Monday here. */
const WEEKDAYS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];

const pad = (n: number) => String(n).padStart(2, "0");

/** The days of a month (yyyy-MM-dd) with empty cells before the first, so it lands under its weekday. */
function monthDays(year: number, month: number): (string | null)[] {
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];
}

/**
 * One month to pick a day from. `start` and `end` (yyyy-MM-dd) mark a chosen
 * range; what a second click means is the caller's business.
 */
export function Calendar({
  start,
  end,
  today,
  min,
  max,
  onPick,
}: {
  start: string;
  end?: string;
  today: string;
  min?: string;
  max?: string;
  onPick: (day: string) => void;
}) {
  const [view, setView] = useState((start || today).slice(0, 7));
  const [year, month] = view.split("-").map(Number);
  const shift = (by: number) => {
    const d = new Date(Date.UTC(year, month - 1 + by, 1));
    setView(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  };
  const last = end || start;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label="Өмнөх сар" disabled={!!min && view <= min.slice(0, 7)} onClick={() => shift(-1)}>
          <ChevronLeft />
        </Button>
        <span aria-live="polite" className="text-sm font-medium">
          {year} · {month}-р сар
        </span>
        <Button type="button" variant="ghost" size="icon" aria-label="Дараах сар" disabled={!!max && view >= max.slice(0, 7)} onClick={() => shift(1)}>
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((w) => (
          <div key={w} aria-hidden className="pb-1 text-center text-[11px] font-medium text-muted-foreground">
            {w}
          </div>
        ))}
        {monthDays(year, month).map((day, i) => {
          if (!day) return <div key={i} />;
          const edge = day === start || day === last;
          return (
            <button
              key={day}
              type="button"
              aria-label={day}
              aria-pressed={edge}
              aria-current={day === today ? "date" : undefined}
              disabled={(!!min && day < min) || (!!max && day > max)}
              onClick={() => onPick(day)}
              className={cn(
                "flex h-10 items-center justify-center rounded-md text-sm tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-35",
                edge ? "bg-cta font-medium text-cta-foreground" : day > start && day < last && start ? "bg-secondary" : "hover:bg-accent",
                day === today && !edge && "font-semibold underline underline-offset-4",
              )}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
