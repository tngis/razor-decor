import { TZDate } from "@date-fns/tz";
import { addDays, differenceInCalendarDays, format, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";
import { UB_TZ } from "@/lib/format";

export const RANGE_PRESETS = [
  { key: "today", label: "Өнөөдөр" },
  { key: "7d", label: "7 хоног" },
  { key: "30d", label: "30 хоног" },
  { key: "month", label: "Энэ сар" },
  { key: "last_month", label: "Өмнөх сар" },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["key"] | "custom";

export type DateRange = {
  preset: RangePreset;
  /** First day, yyyy-MM-dd (Ulaanbaatar). */
  from: string;
  /** Last day, inclusive, yyyy-MM-dd (Ulaanbaatar). */
  to: string;
  /** Inclusive start instant. */
  start: Date;
  /** Exclusive end instant (start of the day after `to`). */
  end: Date;
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_RANGE_DAYS = 366;

type Params = Record<string, string | string[] | undefined>;

export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function parseDay(v: string | undefined): TZDate | null {
  if (!v || !DAY_RE.test(v)) return null;
  const [y, m, d] = v.split("-").map(Number);
  const date = new TZDate(y, m - 1, d, UB_TZ);
  // Reject overflow such as 2026-02-31.
  return format(date, "yyyy-MM-dd") === v ? date : null;
}

function build(preset: RangePreset, start: TZDate, end: TZDate): DateRange {
  return {
    preset,
    from: format(start, "yyyy-MM-dd"),
    to: format(subDays(end, 1), "yyyy-MM-dd"),
    start: new Date(start.getTime()),
    end: new Date(end.getTime()),
  };
}

/** Resolve `?preset=` or `?from=&to=` into Ulaanbaatar day boundaries. Default: last 30 days. */
export function resolveRange(params: Params, fallback: RangePreset = "30d"): DateRange {
  const today = startOfDay(new TZDate(Date.now(), UB_TZ));
  const tomorrow = addDays(today, 1);
  const preset = firstParam(params.preset);
  const from = parseDay(firstParam(params.from));
  const to = parseDay(firstParam(params.to));

  if ((preset === "custom" || !preset) && from && to) {
    let [a, b] = from <= to ? [from, to] : [to, from];
    if (differenceInCalendarDays(b, a) >= MAX_RANGE_DAYS) a = subDays(b, MAX_RANGE_DAYS - 1);
    if (b > today) b = today;
    if (a > b) a = b;
    return build("custom", a, addDays(b, 1));
  }

  switch (preset ?? fallback) {
    case "today":
      return build("today", today, tomorrow);
    case "7d":
      return build("7d", subDays(today, 6), tomorrow);
    case "month":
      return build("month", startOfMonth(today), tomorrow);
    case "last_month": {
      const thisMonth = startOfMonth(today);
      return build("last_month", startOfMonth(subMonths(thisMonth, 1)), thisMonth);
    }
    case "30d":
    default:
      return build("30d", subDays(today, 29), tomorrow);
  }
}

/** Query string that reproduces the range exactly (used by CSV links). */
export function rangeQuery(range: DateRange): string {
  return new URLSearchParams({ from: range.from, to: range.to }).toString();
}

/** «2026.11.25 – 2026.12.24» */
export function rangeLabel({ from, to }: DateRange): string {
  const dots = (day: string) => day.replaceAll("-", ".");
  return from === to ? dots(from) : `${dots(from)} – ${dots(to)}`;
}
