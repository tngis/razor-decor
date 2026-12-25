"use client";

import { X } from "lucide-react";
import { useMemo } from "react";
import { saveDeliveryBlackout } from "@/features/admin/content/actions";
import { Button } from "@/features/admin/ui/button";
import { SettingsCard, useSettings } from "@/features/admin/ui/settings-card";
import { DELIVERY_BLACKOUT_ADMIN_DAYS, DELIVERY_BLACKOUT_LABEL, deliveryBlackoutSchema, formatDayLabel, ubDayFromNow } from "@/lib/delivery";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];

/** Monday = 0. */
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/**
 * Days without delivery, pressed on a calendar of the next two months.
 * Checkout does not offer them; orders already placed keep their day.
 * `now` is the server's, so the first day is the same on both sides.
 */
export function BlackoutEditor({ initial, now, savedAt }: { initial: string[]; now: string; savedAt?: string | null }) {
  const { value, set, card } = useSettings({ days: initial }, (v) => deliveryBlackoutSchema.safeParse(v), saveDeliveryBlackout);
  const { days } = value;
  const months = useMemo(() => {
    const from = new Date(now);
    const byMonth = new Map<string, string[]>();
    for (let i = 1; i <= DELIVERY_BLACKOUT_ADMIN_DAYS; i++) {
      const day = ubDayFromNow(i, from);
      byMonth.set(day.slice(0, 7), [...(byMonth.get(day.slice(0, 7)) ?? []), day]);
    }
    return [...byMonth];
  }, [now]);
  const upcoming = days.filter((d) => d >= months[0][1][0]);

  const toggle = (day: string) => set({ days: days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort() });

  return (
    <SettingsCard title="Хүргэлтгүй өдөр" savedAt={savedAt} {...card}>
      <p className="text-xs text-muted-foreground">
        Хүргэлт хийж чадахгүй өдрүүдээ дарж сонгоно уу. Захиалга өгөхөд тэр өдрүүд сонгогдохгүй болж «{DELIVERY_BLACKOUT_LABEL}» гэж харагдана. Аль хэдийн тэр өдөр рүү өгсөн
        захиалгад нөлөөлөхгүй.
      </p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {months.map(([month, list]) => (
          <div key={month} className="space-y-2">
            <p className="text-sm font-medium">
              {month.slice(0, 4)} оны {Number(month.slice(5))}-р сар
            </p>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((w) => (
                <span key={w} className="text-[11px] text-muted-foreground">
                  {w}
                </span>
              ))}
              {list.map((day, i) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggle(day)}
                  aria-pressed={days.includes(day)}
                  aria-label={formatDayLabel(day)}
                  style={i === 0 ? { gridColumnStart: weekday(day) + 1 } : undefined}
                  className={cn("aspect-square rounded-md text-sm tabular-nums transition-colors", days.includes(day) ? "bg-cta font-medium text-cta-foreground" : "bg-secondary hover:bg-accent")}
                >
                  {Number(day.slice(8))}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {upcoming.length ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm">
              Хаагдсан өдөр: <span className="font-medium tabular-nums">{upcoming.length}</span>
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => set({ days: [] })}>
              Бүгдийг арилгах
            </Button>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {upcoming.map((day) => (
              <li key={day}>
                <button
                  type="button"
                  onClick={() => toggle(day)}
                  aria-label={`${formatDayLabel(day)}, нээх`}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full bg-secondary pl-3 pr-2 text-xs tabular-nums transition-colors hover:bg-accent"
                >
                  {formatDayLabel(day)}
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Хаагдсан өдөр алга, бүх өдөр хүргэлттэй.</p>
      )}
    </SettingsCard>
  );
}
