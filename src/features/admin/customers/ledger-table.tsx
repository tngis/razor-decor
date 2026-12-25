"use client";

import Link from "next/link";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatDelta } from "./labels";

export type LedgerTableRow = {
  id: string;
  userId: string;
  customer: string;
  phone: string | null;
  reason: string;
  orderId: string | null;
  note: string | null;
  by: string | null;
  delta: number;
  createdAt: string;
};

const Delta = ({ value }: { value: number }) => <span className={cn("whitespace-nowrap font-medium tabular-nums", value > 0 && "text-success")}>{formatDelta(value)}</span>;

function Why({ row }: { row: LedgerTableRow }) {
  return (
    <span className="wrap-anywhere">
      {row.reason}
      {row.orderId ? (
        <>
          {" · "}
          <Link href={`/admin/orders/${row.orderId}`} className={cn("underline-offset-4 hover:underline", row.note && "font-mono text-xs")}>
            {row.note ?? "захиалга"}
          </Link>
        </>
      ) : row.note ? (
        <span className="text-muted-foreground"> · {row.note}</span>
      ) : null}
      {row.by ? <span className="text-muted-foreground"> · {row.by}</span> : null}
    </span>
  );
}

const COLUMNS: Column<LedgerTableRow>[] = [
  {
    id: "customer",
    header: "Харилцагч",
    sort: (r) => r.customer,
    cell: (r) => (
      <>
        <Link href={`/admin/customers/${r.userId}`} className="font-medium underline-offset-4 hover:underline">
          {r.customer}
        </Link>
        {r.phone ? <span className="block text-xs tabular-nums text-muted-foreground">{r.phone}</span> : null}
      </>
    ),
  },
  { id: "why", header: "Шалтгаан", sort: (r) => r.reason, cell: (r) => <Why row={r} /> },
  { id: "at", header: "Огноо", sort: (r) => r.createdAt, first: "desc", className: "whitespace-nowrap tabular-nums text-muted-foreground", cell: (r) => formatDateTime(r.createdAt) },
  { id: "delta", header: "Оноо", align: "right", sort: (r) => r.delta, cell: (r) => <Delta value={r.delta} /> },
];

/** The latest changes of everyone's points. */
export function LedgerTable({ rows }: { rows: LedgerTableRow[] }) {
  return (
    <DataTable
      label="Онооны сүүлийн гүйлгээ"
      columns={COLUMNS}
      rows={rows}
      limit={20}
      phoneSort={false}
      rowHref={(r) => `/admin/customers/${r.userId}`}
      renderCard={(r) => (
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-3">
            <Link href={`/admin/customers/${r.userId}`} className="min-w-0 font-medium wrap-anywhere">
              {r.customer}
            </Link>
            <Delta value={r.delta} />
          </div>
          <p>
            <Why row={r} />
          </p>
          <p className="text-xs tabular-nums text-muted-foreground">{formatDateTime(r.createdAt)}</p>
        </div>
      )}
    />
  );
}
