"use client";

import { X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveDeliveryBlackout } from "@/features/admin/content/actions";
import { DELIVERY_BLACKOUT_ADMIN_DAYS, DELIVERY_BLACKOUT_LABEL, formatDayLabel, ubDayFromNow } from "@/lib/delivery";
import { cn } from "@/lib/utils";

const WEEK = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];
const MONTHS = ["1-р сар", "2-р сар", "3-р сар", "4-р сар", "5-р сар", "6-р сар", "7-р сар", "8-р сар", "9-р сар", "10-р сар", "11-р сар", "12-р сар"];

/** Whole days without delivery (Vonscent «Хүргэлтгүй өдөр»): checkout disables them, existing orders are untouched. */
export function BlackoutEditor({ initial }: { initial: string[] }) {
  const [days, setDays] = useState<Set<string>>(new Set(initial));
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  // Tomorrow … +60 days, grouped by month, Monday-first.
  const months = useMemo(() => {
    const list = Array.from({ length: DELIVERY_BLACKOUT_ADMIN_DAYS }, (_, i) => ubDayFromNow(i + 1));
    const groups = new Map<string, string[]>();
    for (const d of list) {
      const key = d.slice(0, 7);
      groups.set(key, [...(groups.get(key) ?? []), d]);
    }
    return [...groups.entries()];
  }, []);

  function toggle(d: string) {
    setDays((s) => {
      const n = new Set(s);
      if (n.has(d)) n.delete(d);
      else n.add(d);
      return n;
    });
    setDirty(true);
  }

  function save() {
    start(async () => {
      const r = await saveDeliveryBlackout({ days: [...days] });
      if ("error" in r) toast.error(r.error);
      else {
        toast.success("Хүргэлтгүй өдрүүд хадгалагдлаа");
        setDirty(false);
      }
    });
  }

  const sorted = [...days].sort();

  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <div>
        <h2 className="text-xl font-semibold">Хүргэлтгүй өдөр</h2>
        <p className="text-sm text-muted-foreground">
          Сонгосон өдөр checkout дээр идэвхгүй болж «{DELIVERY_BLACKOUT_LABEL}» гэж харагдана. Аль хэдийн хийгдсэн захиалгад нөлөөлөхгүй.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {months.map(([key, list]) => {
          const [y, m] = key.split("-").map(Number);
          const firstDow = (new Date(Date.UTC(y, m - 1, Number(list[0].slice(8)))).getUTCDay() + 6) % 7;
          return (
            <div key={key} className="flex flex-col gap-2">
              <span className="text-sm font-semibold">
                {y} оны {MONTHS[m - 1]}
              </span>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {WEEK.map((w) => (
                  <span key={w} className="text-muted-foreground">
                    {w}
                  </span>
                ))}
                {Array.from({ length: firstDow }, (_, i) => (
                  <span key={`pad-${i}`} />
                ))}
                {list.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggle(d)}
                    aria-pressed={days.has(d)}
                    aria-label={formatDayLabel(d)}
                    className={cn("aspect-square rounded text-sm", days.has(d) ? "bg-danger text-white" : "hover:bg-muted")}
                  >
                    {Number(d.slice(8))}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Хаагдсан өдөр: {sorted.length}</span>
        {sorted.map((d) => (
          <button key={d} type="button" onClick={() => toggle(d)} className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5">
            {formatDayLabel(d)} <X className="size-3" aria-hidden />
          </button>
        ))}
        {sorted.length ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setDays(new Set());
              setDirty(true);
            }}
          >
            Бүгдийг арилгах
          </Button>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={pending || !dirty}>
          {pending ? "Хадгалж байна…" : "Хадгалах"}
        </Button>
        {dirty ? <span className="text-sm text-warning">Хадгалаагүй өөрчлөлт байна</span> : null}
      </div>
    </section>
  );
}
