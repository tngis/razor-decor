"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Card } from "./card";
import { Select } from "./select";
import { Table, TableBody, TableCell, TableHead, TableHeader } from "./table";

type SortValue = string | number | null | undefined;
export type Sorting = { id: string; dir: "asc" | "desc" } | null;

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** What the column sorts by; `true` when the server does the sorting. Without it the header is plain text. */
  sort?: true | ((row: T) => SortValue);
  /** The first click's direction: from the largest for numbers (align right), otherwise from A. */
  first?: "asc" | "desc";
  /** The server knows only the first direction: a second click turns the sorting off. */
  oneWay?: boolean;
  align?: "right" | "center";
  className?: string;
};

// A click on a link or a control inside a row is that control's own.
const CONTROL = "a,button,input,select,textarea,label,[role='menuitem'],[data-no-row-link]";

function compare(a: SortValue, b: SortValue) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "mn", { numeric: true });
}

/**
 * The admin's list: a table with sortable headers from `md` up, cards with a
 * sort list on a phone. Both are in the HTML and CSS shows one, so nothing
 * jumps while the page starts; row dialogs must mount only while open.
 *
 * A whole row opens its page (`rowHref`), with cmd/ctrl for a new tab. The
 * keyboard's way in is the link in the first column.
 */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  label,
  renderCard,
  rowHref,
  sorting: givenSorting,
  onSortingChange,
  resetLabel = "Эрэмбэлэхгүй",
  phoneSort = true,
  dense = false,
  limit,
  rowClassName,
}: {
  columns: Column<T>[];
  rows: T[];
  label: string;
  renderCard: (row: T) => React.ReactNode;
  rowHref?: (row: T) => string;
  /** With both of these the caller sorts (in the URL); otherwise the rows given are sorted here. */
  sorting?: Sorting;
  onSortingChange?: (next: Sorting) => void;
  resetLabel?: string;
  /** Off where the page's own toolbar has the order. */
  phoneSort?: boolean;
  dense?: boolean;
  /** So many rows at first and a button for the rest: a table among others on a report. */
  limit?: number;
  rowClassName?: (row: T) => string | undefined;
}) {
  const router = useRouter();
  const sortId = useId();
  const [ownSorting, setOwnSorting] = useState<Sorting>(null);
  const [all, setAll] = useState(false);
  const sorting = onSortingChange ? (givenSorting ?? null) : ownSorting;
  const setSorting = onSortingChange ?? setOwnSorting;

  const sorted = useMemo(() => {
    const by = columns.find((c) => c.id === ownSorting?.id)?.sort;
    if (!ownSorting || typeof by !== "function") return rows;
    const sign = ownSorting.dir === "asc" ? 1 : -1;
    // Empty values stay last in both directions.
    return [...rows].sort((a, b) => {
      const [x, y] = [by(a), by(b)];
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
      return sign * compare(x, y);
    });
  }, [rows, columns, ownSorting]);

  const firstDir = (c: Column<T>) => c.first ?? (c.align === "right" ? "desc" : "asc");

  /** The useful way round first, then the other, then off. */
  function toggle(column: Column<T>) {
    const first = firstDir(column);
    if (sorting?.id !== column.id) return setSorting({ id: column.id, dir: first });
    setSorting(sorting.dir === first && !column.oneWay ? { id: column.id, dir: first === "asc" ? "desc" : "asc" } : null);
  }

  const sortable = columns.filter((c) => c.sort);
  const shown = limit && !all ? sorted.slice(0, limit) : sorted;
  const pad = dense && "px-3";

  return (
    <>
      <div className="space-y-2 md:hidden">
        {phoneSort && sortable.length > 0 && rows.length > 1 ? (
          <>
            <span id={sortId} className="sr-only">
              Эрэмбэ
            </span>
            <Select
              aria-labelledby={sortId}
              icon={<ArrowUpDown className="size-4 shrink-0 opacity-60" aria-hidden />}
              value={sorting ? `${sorting.id}:${sorting.dir}` : "none"}
              onValueChange={(v) => {
                const [id, dir] = v.split(":");
                setSorting(v === "none" ? null : { id, dir: dir === "asc" ? "asc" : "desc" });
              }}
              options={[
                { value: "none", label: resetLabel },
                ...sortable.flatMap((c) =>
                  [
                    { value: `${c.id}:asc`, label: `${c.header} — өсөхөөр` },
                    { value: `${c.id}:desc`, label: `${c.header} — буурахаар` },
                  ].filter((o) => !c.oneWay || o.value.endsWith(`:${firstDir(c)}`)),
                ),
              ]}
            />
          </>
        ) : null}
        <ul aria-label={label} className="space-y-2">
          {shown.map((row) => (
            <li key={row.id}>
              <Card className={cn("p-4 text-sm", rowClassName?.(row))}>{renderCard(row)}</Card>
            </li>
          ))}
        </ul>
      </div>

      <Card className="overflow-hidden max-md:hidden">
        <Table aria-label={label}>
          <TableHeader>
            <tr>
              {columns.map((c) => {
                const dir = sorting?.id === c.id ? sorting.dir : null;
                const Arrow = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown;
                return (
                  <TableHead
                    key={c.id}
                    aria-sort={!c.sort ? undefined : dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}
                    className={cn(pad, c.align === "right" && "text-right", c.align === "center" && "text-center")}
                  >
                    {c.sort ? (
                      <button
                        type="button"
                        onClick={() => toggle(c)}
                        className={cn("inline-flex items-center gap-1 hover:text-foreground", dir && "text-foreground")}
                      >
                        {c.header}
                        <Arrow className={cn("size-3", !dir && "opacity-50")} aria-hidden />
                      </button>
                    ) : (
                      c.header
                    )}
                  </TableHead>
                );
              })}
            </tr>
          </TableHeader>
          <TableBody>
            {shown.map((row) => {
              const href = rowHref?.(row);
              return (
                <tr
                  key={row.id}
                  className={cn(href && "cursor-pointer", rowClassName?.(row))}
                  onClick={
                    href
                      ? (e) => {
                          // Something in a dialog that belongs to the row, but is not in it on the page.
                          if (!e.currentTarget.contains(e.target as Node)) return;
                          if ((e.target as HTMLElement).closest(CONTROL)) return;
                          // Selecting a phone number to copy ends in a click too.
                          if (window.getSelection()?.toString()) return;
                          if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
                          else router.push(href);
                        }
                      : undefined
                  }
                >
                  {columns.map((c) => (
                    <TableCell
                      key={c.id}
                      className={cn(pad, c.align === "right" && "text-right tabular-nums", c.align === "center" && "text-center", c.className)}
                    >
                      {c.cell(row)}
                    </TableCell>
                  ))}
                </tr>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      {shown.length < sorted.length ? (
        <Button type="button" variant="secondary" size="sm" className="mt-3 max-md:h-11" onClick={() => setAll(true)}>
          Бүгдийг харах ({sorted.length})
        </Button>
      ) : null}
    </>
  );
}

/** Up to three label/value pairs under a card's heading. */
export function CardStats({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid gap-2", items.length >= 3 ? "grid-cols-3" : "grid-cols-2", className)}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{i.label}</dt>
          <dd className="truncate tabular-nums">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
