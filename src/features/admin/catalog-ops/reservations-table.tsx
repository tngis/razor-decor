"use client";

import Link from "next/link";
import { ORDER_TONE } from "@/features/admin/orders/status-tone";
import { Badge } from "@/features/admin/ui/badge";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime } from "@/lib/format";
import type { Reservation } from "./reservations";

const columns: Column<Reservation>[] = [
  {
    id: "order",
    header: "Захиалга",
    className: "whitespace-nowrap",
    sort: (r) => r.order?.number,
    cell: (r) =>
      r.order ? (
        <>
          <Link href={`/admin/orders/${r.order.id}`} className="font-medium underline-offset-4 hover:underline">
            {r.order.number}
          </Link>
          <span className="block text-xs text-muted-foreground">
            {r.order.customer} · {r.order.phone}
          </span>
        </>
      ) : (
        "—"
      ),
  },
  {
    id: "product",
    header: "Бараа",
    sort: (r) => r.productName,
    cell: (r) => (
      <>
        {r.productName}
        <span className="block text-xs text-muted-foreground">
          <span className="font-mono">{r.sku}</span> · {r.label}
        </span>
      </>
    ),
  },
  { id: "quantity", header: "Тоо", align: "right", sort: (r) => r.quantity, cell: (r) => r.quantity },
  {
    id: "status",
    header: "Захиалгын төлөв",
    cell: (r) => (r.order ? <Badge tone={ORDER_TONE[r.order.status]}>{ORDER_STATUS_LABEL[r.order.status]}</Badge> : "—"),
  },
  {
    id: "created",
    header: "Түгжсэн",
    sort: (r) => r.createdAt,
    first: "desc",
    className: "whitespace-nowrap tabular-nums text-muted-foreground",
    cell: (r) => formatDateTime(r.createdAt),
  },
  {
    id: "expires",
    header: "Хугацаа нь",
    sort: (r) => r.expiresAt,
    first: "desc",
    className: "whitespace-nowrap tabular-nums text-muted-foreground",
    cell: (r) => formatDateTime(r.expiresAt),
  },
];

/** What was held and then sold or let go. */
export function PastReservations({ rows }: { rows: Reservation[] }) {
  return (
    <DataTable
      columns={columns}
      rows={rows}
      label="Нөөцлөлтийн түүх"
      resetLabel="Шинэ нь эхэнд"
      renderCard={(r) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {r.order ? (
                <Link href={`/admin/orders/${r.order.id}`} className="font-medium">
                  {r.order.number}
                </Link>
              ) : (
                "—"
              )}
              {r.order ? (
                <p className="truncate text-xs text-muted-foreground">
                  {r.order.customer} · {r.order.phone}
                </p>
              ) : null}
            </div>
            {r.order ? (
              <Badge tone={ORDER_TONE[r.order.status]} className="shrink-0">
                {ORDER_STATUS_LABEL[r.order.status]}
              </Badge>
            ) : null}
          </div>
          <div>
            <p>
              {r.productName} <span className="font-medium tabular-nums">× {r.quantity}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{r.sku}</span> · {r.label}
            </p>
            <p className="text-xs tabular-nums text-muted-foreground">
              {formatDateTime(r.createdAt)} – {formatDateTime(r.expiresAt)}
            </p>
          </div>
        </div>
      )}
    />
  );
}
