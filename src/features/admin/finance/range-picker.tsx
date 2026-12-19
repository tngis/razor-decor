import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { RANGE_PRESETS, type DateRange } from "./range";

/** Preset links + a plain GET form for a custom range. Works without JavaScript. */
export function RangePicker({ basePath, range, keep = {} }: { basePath: string; range: DateRange; keep?: Record<string, string | undefined> }) {
  const extra = Object.fromEntries(Object.entries(keep).filter((e): e is [string, string] => Boolean(e[1])));
  const href = (preset: string) => `${basePath}?${new URLSearchParams({ ...extra, preset }).toString()}`;
  return (
    <div className="flex flex-col gap-3 rounded border p-4 lg:flex-row lg:items-end lg:justify-between">
      <nav className="flex flex-wrap gap-2" aria-label="Хугацаа">
        {RANGE_PRESETS.map((p) => (
          <Link
            key={p.key}
            href={href(p.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm",
              range.preset === p.key ? "border-foreground bg-foreground text-background" : "border-border-strong",
            )}
          >
            {p.label}
          </Link>
        ))}
      </nav>
      <form action={basePath} method="get" className="flex flex-wrap items-end gap-2">
        {Object.entries(extra).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <input type="hidden" name="preset" value="custom" />
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Эхлэх
          <Input type="date" name="from" defaultValue={range.from} className="h-9 w-40 text-sm" required />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Дуусах
          <Input type="date" name="to" defaultValue={range.to} className="h-9 w-40 text-sm" required />
        </label>
        <Button type="submit" size="sm" variant={range.preset === "custom" ? "primary" : "outline"}>
          Харах
        </Button>
      </form>
    </div>
  );
}
