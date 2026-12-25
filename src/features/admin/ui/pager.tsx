import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "./button";

const n = (v: number) => v.toLocaleString("mn-MN");

/**
 * «Нийт 132 · 1–50» and the two steps. The total is always there: without it a
 * filter that matches 3 rows and one that matches 300 look the same.
 * `page` is 0-based. `scroll={false}` for a list low on a longer page: a step stays there.
 */
export function Pager({ page, perPage, total, href, scroll }: { page: number; perPage: number; total: number; href: (page: number) => string; scroll?: boolean }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const step = (to: number, label: string) =>
    to >= 0 && to < pages ? (
      <Button asChild variant="secondary" size="sm" className="h-11 md:h-9">
        <Link href={href(to)} scroll={scroll}>
          {label}
        </Link>
      </Button>
    ) : (
      <Button variant="secondary" size="sm" className="h-11 md:h-9" disabled>
        {label}
      </Button>
    );
  return (
    <nav aria-label="Хуудаслалт" className="flex items-center justify-end gap-2 text-sm">
      <span className="tabular-nums text-muted-foreground">
        Нийт {n(total)}
        {pages > 1 ? ` · ${n(Math.min(page * perPage + 1, total))}–${n(Math.min((page + 1) * perPage, total))}` : null}
      </span>
      {pages > 1 ? (
        <>
          {step(page - 1, "Өмнөх")}
          {step(page + 1, "Дараах")}
        </>
      ) : null}
    </nav>
  );
}

/**
 * Opens a list's first page when the one asked for is past the end: its only
 * row has just been dealt with, or the link is old. «Nothing here» would be
 * wrong. PostgREST answers such a page with an error of its own, PGRST103; any
 * other error is left for the page to say.
 */
export function leaveEmptyPage(page: number, rows: readonly unknown[], error: { code?: string } | boolean | string | null | undefined, first: string) {
  const failed = !!error && !(typeof error === "object" && error.code === "PGRST103");
  if (page > 0 && rows.length === 0 && !failed) redirect(first);
}

/** Links that change some of a list's filters and keep the rest. `undefined` or "" removes one. */
export function makeHref(basePath: string, current: Record<string, string | undefined>) {
  return (patch: Record<string, string | undefined> = {}) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...current, ...patch })) if (v) p.set(k, v);
    const qs = p.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
}
