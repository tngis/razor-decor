"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// One shared 1-second clock for every countdown on the page.
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => now || Date.now();
const getServerSnapshot = () => 0;

/** Current time on the client (ticks every second); 0 during SSR/hydration. */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatRemaining(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d} өдөр ${pad(h)}:${pad(m)}:${pad(sec)}`;
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

/** "Дуусахад 2 өдөр 03:12:45 үлдлээ". Renders nothing until hydrated or after the end. */
export function SaleCountdown({ endsAt, className, compact }: { endsAt: string; className?: string; compact?: boolean }) {
  const t = useNow();
  if (!t) return null;
  const left = Date.parse(endsAt) - t;
  if (!(left > 0)) return compact ? null : <span className={cn("text-sm text-muted-foreground", className)}>Хямдрал дууссан</span>;
  return (
    <span className={cn("tabular-nums", className)} suppressHydrationWarning>
      {compact ? formatRemaining(left) : `Дуусахад ${formatRemaining(left)} үлдлээ`}
    </span>
  );
}
