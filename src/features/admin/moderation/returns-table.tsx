"use client";

import Link from "next/link";
import { Badge } from "@/features/admin/ui/badge";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { formatDateTime } from "@/lib/format";
import { RETURN_STATUS_LABEL, RETURN_STATUS_TONE, type ReturnStatus } from "./labels";

export type ReturnRow = {
  id: string;
  orderId: string;
  orderNumber: string | null;
  customerName: string | null;
  phone: string | null;
  itemCount: number;
  reason: string;
  status: ReturnStatus;
  createdAt: string;
};

const href = (r: ReturnRow) => `/admin/returns/${r.id}`;
const status = (r: ReturnRow) => <Badge tone={RETURN_STATUS_TONE[r.status]}>{RETURN_STATUS_LABEL[r.status]}</Badge>;

const columns: Column<ReturnRow>[] = [
  {
    id: "created",
    header: "Огноо",
    cell: (r) => (
      <Link href={href(r)} className="whitespace-nowrap tabular-nums underline-offset-4 hover:underline">
        {formatDateTime(r.createdAt)}
      </Link>
    ),
  },
  {
    id: "order",
    header: "Захиалга",
    cell: (r) =>
      r.orderNumber ? (
        <Link href={`/admin/orders/${r.orderId}`} className="whitespace-nowrap font-mono underline-offset-4 hover:underline">
          {r.orderNumber}
        </Link>
      ) : (
        "—"
      ),
  },
  { id: "name", header: "Харилцагч", className: "min-w-32", cell: (r) => r.customerName ?? "—" },
  { id: "phone", header: "Утас", className: "whitespace-nowrap text-muted-foreground", cell: (r) => r.phone ?? "—" },
  { id: "items", header: "Бараа", align: "right", cell: (r) => r.itemCount },
  { id: "reason", header: "Шалтгаан", className: "max-w-sm", cell: (r) => <span className="line-clamp-2 wrap-anywhere">{r.reason}</span> },
  { id: "status", header: "Төлөв", cell: status },
];

export function ReturnsTable({ rows }: { rows: ReturnRow[] }) {
  return (
    <DataTable
      label="Буцаалтын хүсэлтүүд"
      columns={columns}
      rows={rows}
      rowHref={href}
      dense
      renderCard={(r) => (
        <Link href={href(r)} className="block space-y-2">
          <span className="flex items-center justify-between gap-3">
            <span className="font-mono font-medium">{r.orderNumber ?? "—"}</span>
            {status(r)}
          </span>
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block truncate">{r.customerName ?? "—"}</span>
              <span className="block text-xs text-muted-foreground">{r.phone}</span>
            </span>
            <span className="shrink-0 text-right text-xs text-muted-foreground">
              {formatDateTime(r.createdAt)}
              <span className="mt-0.5 block">{r.itemCount} бараа</span>
            </span>
          </span>
          <span className="line-clamp-2 text-muted-foreground wrap-anywhere">{r.reason}</span>
        </Link>
      )}
    />
  );
}
