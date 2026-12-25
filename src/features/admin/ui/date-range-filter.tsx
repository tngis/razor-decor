"use client";

import { CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { ubToday } from "@/lib/delivery";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Dialog, DialogContent } from "./dialog";

const CUSTOM = "custom";

const dots = (day: string) => day.replaceAll("-", ".");

function label(from: string, to: string) {
  if (from && to) return from === to ? dots(from) : `${dots(from)} – ${dots(to)}`;
  return from ? `${dots(from)}-с хойш` : to ? `${dots(to)} хүртэл` : "Тодорхой хугацаа";
}

/**
 * A list's or report's period: ready-made ones as chips and a calendar for the
 * rest. The chip lights up at once; the figures follow when they arrive.
 *
 * `soft` when it sits next to a filter that matters more (orders' status).
 */
export function DateRangeFilter({
  basePath,
  params = {},
  param,
  presets,
  active,
  from = "",
  to = "",
  tone = "strong",
  className,
}: {
  basePath: string;
  /** The page's other filters, kept as they are. */
  params?: Record<string, string | undefined>;
  /** The query parameter that holds a preset. */
  param: string;
  presets: readonly { key: string; label: string }[];
  /** The chosen preset's key; empty when the days in `from` and `to` were picked (or nothing was). */
  active: string;
  from?: string;
  to?: string;
  tone?: "strong" | "soft";
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const custom = !active && !!(from || to);
  const [current, setCurrent] = useOptimistic(custom ? CUSTOM : active);

  function go(key: string, range: { from?: string; to?: string } = {}) {
    const q = new URLSearchParams();
    const next = { ...params, page: undefined, [param]: key === CUSTOM ? undefined : key, ...range };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    startTransition(() => {
      setCurrent(key);
      router.push(q.size ? `${basePath}?${q}` : basePath, { scroll: false });
    });
  }

  const chip = (on: boolean) =>
    cn(
      "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors md:min-h-9",
      tone === "soft"
        ? on
          ? "bg-secondary text-foreground"
          : "text-muted-foreground hover:text-foreground"
        : on
          ? "bg-cta text-cta-foreground"
          : "bg-secondary text-muted-foreground hover:text-foreground",
    );

  return (
    <div role="group" aria-label="Хугацаа" aria-busy={pending} className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {presets.map((p) => (
        <button key={p.key} type="button" aria-pressed={current === p.key} onClick={() => go(p.key)} className={chip(current === p.key)}>
          {p.label}
        </button>
      ))}
      <button type="button" aria-pressed={current === CUSTOM} onClick={() => setOpen(true)} className={chip(current === CUSTOM)}>
        <CalendarDays className="size-3.5" aria-hidden />
        {custom ? label(from, to) : "Тодорхой хугацаа"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open ? (
          <RangeDialog
            from={custom ? from : ""}
            to={custom ? to : ""}
            onCancel={() => setOpen(false)}
            onApply={(range) => {
              setOpen(false);
              go(CUSTOM, range);
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function RangeDialog({
  from,
  to,
  onCancel,
  onApply,
}: {
  from: string;
  to: string;
  onCancel: () => void;
  onApply: (range: { from: string; to: string }) => void;
}) {
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  const today = ubToday();

  /** First click starts a range, the second ends it; a day before the start begins again. */
  function pick(day: string) {
    if (start && !end && day >= start) return setEnd(day);
    setStart(day);
    setEnd("");
  }

  return (
    <DialogContent
      title="Хугацаа сонгох"
      description="Эхлэх өдрөө дараад, дараа нь дуусах өдрөө дарна."
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Болих
          </Button>
          <Button type="button" disabled={!start} onClick={() => onApply({ from: start, to: end || start })}>
            Шүүх
          </Button>
        </>
      }
    >
      <Calendar start={start} end={end} today={today} max={today} onPick={pick} />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {!start ? "Хуанлиас өдөр сонгоно уу." : end ? label(start, end) : `${dots(start)}: дуусах өдрөө сонгоно уу, эсвэл энэ нэг өдрөөр шүүнэ.`}
      </p>
    </DialogContent>
  );
}
