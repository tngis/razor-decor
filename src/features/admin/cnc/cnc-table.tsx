"use client";

import Link from "next/link";
import { CNC_TONE } from "@/features/admin/orders/status-tone";
import { Badge } from "@/features/admin/ui/badge";
import { CardStats, DataTable, type Column, type Sorting } from "@/features/admin/ui/data-table";
import { useUrlFilter } from "@/features/admin/ui/icon-filter";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { formatDate, formatDateTime, formatMNT } from "@/lib/format";
import type { CncRow } from "./queries";

const href = (c: CncRow) => `/admin/cnc/${c.id}`;

const customer = (c: CncRow) => (
  <>
    {c.customerName}
    {c.guest ? <span className="text-xs text-muted-foreground"> (зочин)</span> : null}
  </>
);
const status = (c: CncRow) => <Badge tone={CNC_TONE[c.status]} className="whitespace-nowrap">{CNC_STATUS_LABEL[c.status]}</Badge>;
const needed = (c: CncRow) => (c.neededBy ? formatDate(c.neededBy) : "—");
const quote = (c: CncRow) => (c.quoteAmount ? formatMNT(c.quoteAmount) : "—");

const columns: Column<CncRow>[] = [
  {
    id: "number",
    header: "Дугаар",
    sort: true,
    first: "desc",
    cell: (c) => (
      <Link href={href(c)} className="whitespace-nowrap font-mono underline-offset-4 hover:underline">
        {c.number}
      </Link>
    ),
  },
  { id: "created", header: "Огноо", sort: true, first: "desc", className: "whitespace-nowrap text-muted-foreground", cell: (c) => formatDateTime(c.createdAt) },
  { id: "needed", header: "Хэрэгтэй огноо", sort: true, className: "whitespace-nowrap", cell: needed },
  { id: "name", header: "Харилцагч", sort: true, className: "min-w-32", cell: customer },
  { id: "phone", header: "Утас", className: "whitespace-nowrap text-muted-foreground", cell: (c) => c.phone },
  { id: "material", header: "Материал", className: "whitespace-nowrap", cell: (c) => `${c.material} × ${c.quantity}` },
  { id: "quote", header: "Санал", sort: true, align: "right", className: "whitespace-nowrap font-medium", cell: quote },
  { id: "status", header: "Төлөв", cell: status },
];

/** `initial` is the list's own order, which the URL leaves out. */
export function CncTable({ rows, sorting, initial }: { rows: CncRow[]; sorting: Sorting; initial: NonNullable<Sorting> }) {
  const { set, pending } = useUrlFilter();
  return (
    <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
      <DataTable
        label="CNC хүсэлтийн жагсаалт"
        columns={columns}
        rows={rows}
        rowHref={href}
        sorting={sorting}
        onSortingChange={(next) => {
          const own = !next || (next.id === initial.id && next.dir === initial.dir);
          set({ sort: own ? "" : next.id, dir: own ? "" : next.dir });
        }}
        resetLabel="Анхдагч эрэмбэ"
        dense
        renderCard={(c) => (
          <Link href={href(c)} className="block space-y-2">
            <span className="flex items-center justify-between gap-3">
              <span className="font-mono font-medium">{c.number}</span>
              {status(c)}
            </span>
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate">{customer(c)}</span>
                <span className="block text-xs text-muted-foreground">{c.phone}</span>
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(c.createdAt)}</span>
            </span>
            <span className="block">
              {c.material} × {c.quantity}
            </span>
            <CardStats
              items={[
                { label: "Хэрэгтэй огноо", value: needed(c) },
                { label: "Санал", value: quote(c) },
              ]}
            />
          </Link>
        )}
      />
    </div>
  );
}
