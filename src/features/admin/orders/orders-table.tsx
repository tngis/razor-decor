"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { setOrderStatus } from "@/features/admin/actions";
import { Badge } from "@/features/admin/ui/badge";
import { Checkbox } from "@/features/admin/ui/checkbox";
import { type Column, DataTable, type Sorting } from "@/features/admin/ui/data-table";
import { offline } from "@/features/admin/ui/offline";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { formatDayChip } from "@/lib/delivery";
import { formatDateTime, formatMNT } from "@/lib/format";
import type { AdminOrderRow } from "./queries";
import { ORDER_TONE } from "./status-tone";

const href = (o: AdminOrderRow) => `/admin/orders/${o.id}`;

const columns: Column<AdminOrderRow>[] = [
  {
    id: "number",
    header: "Дугаар",
    sort: true,
    first: "desc",
    cell: (o) => (
      <Link href={href(o)} className="whitespace-nowrap font-mono underline-offset-4 hover:underline">
        {o.number}
      </Link>
    ),
  },
  {
    id: "created",
    header: "Огноо",
    sort: true,
    first: "desc",
    className: "text-muted-foreground",
    cell: (o) => formatDateTime(o.createdAt),
  },
  { id: "deliver", header: "Хүргэх өдөр", sort: true, className: "whitespace-nowrap", cell: (o) => <Delivery order={o} /> },
  { id: "name", header: "Харилцагч", sort: true, className: "min-w-32", cell: (o) => <Customer order={o} /> },
  { id: "phone", header: "Утас", className: "whitespace-nowrap text-muted-foreground", cell: (o) => o.phone },
  { id: "total", header: "Дүн", sort: true, align: "right", className: "whitespace-nowrap font-medium", cell: (o) => formatMNT(o.total) },
  { id: "payment", header: "Төлбөр", cell: (o) => <Payment order={o} /> },
  { id: "status", header: "Төлөв", cell: (o) => <Badge tone={ORDER_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge> },
  { id: "prepared", header: "Бэлдсэн", align: "center", cell: (o) => <PreparedToggle order={o} /> },
];

/** `sorting` is what the list is sorted by now; `initial` is the tab's own order, which the URL leaves out. */
export function OrdersTable({ rows, sorting, initial }: { rows: AdminOrderRow[]; sorting: Sorting; initial: NonNullable<Sorting> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function onSortingChange(next: Sorting) {
    const q = new URLSearchParams(params.toString());
    const isInitial = !next || (next.id === initial.id && next.dir === initial.dir);
    for (const [k, v] of [["sort", next?.id], ["dir", next?.dir]] as const) {
      if (isInitial || !v) q.delete(k);
      else q.set(k, v);
    }
    q.delete("page");
    router.push(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
  }

  return (
    <DataTable
      label="Захиалгын жагсаалт"
      columns={columns}
      rows={rows}
      rowHref={href}
      sorting={sorting}
      onSortingChange={onSortingChange}
      resetLabel="Анхдагч эрэмбэ"
      dense
      renderCard={(o) => (
        <div className="space-y-3">
          <Link href={href(o)} className="block space-y-2">
            <span className="flex items-center justify-between gap-3">
              <span className="font-mono font-medium">{o.number}</span>
              <span className="font-medium tabular-nums">{formatMNT(o.total)}</span>
            </span>
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate">
                  <Customer order={o} />
                </span>
                <span className="block text-xs text-muted-foreground">{o.phone}</span>
              </span>
              <span className="shrink-0 text-right text-xs text-muted-foreground">
                <span className="block">{formatDateTime(o.createdAt)}</span>
                <span className="mt-0.5 block">
                  <Delivery order={o} />
                </span>
              </span>
            </span>
            <span className="flex flex-wrap gap-2">
              <Badge tone={ORDER_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
              {o.paid && o.status !== "cancelled" ? null : <Payment order={o} />}
            </span>
          </Link>
          {/* Outside the link: a tap on the box must not open the order. */}
          {isPreparable(o) ? (
            <label className="flex min-h-9 items-center gap-2.5">
              <PreparedToggle order={o} />
              Бэлдсэн
            </label>
          ) : null}
        </div>
      )}
    />
  );
}

function Customer({ order }: { order: AdminOrderRow }) {
  return (
    <>
      {order.customerName}
      {order.guest ? <span className="text-xs text-muted-foreground"> (зочин)</span> : null}
    </>
  );
}

/** The day, and the zone it goes to. */
function Delivery({ order }: { order: AdminOrderRow }) {
  if (order.deliveryMethod === "pickup") return "Очиж авна";
  return (
    <>
      {order.deliverOn ? formatDayChip(order.deliverOn) : "—"}
      {order.zone ? <span className="text-muted-foreground"> · {order.zone}</span> : null}
    </>
  );
}

/** A badge only where someone has to act: unpaid, or paid and then cancelled. */
function Payment({ order }: { order: AdminOrderRow }) {
  if (order.status === "cancelled") return order.paid ? <Badge tone="danger">Буцаах шаардлагатай</Badge> : <span className="text-muted-foreground">—</span>;
  return order.paid ? <span className="text-xs text-muted-foreground">Төлсөн</span> : <Badge>Төлөөгүй</Badge>;
}

const isPreparable = (o: AdminOrderRow) => o.status === "paid" || o.status === "processing";

/** «Бэлдсэн» moves the order between paid and processing. The box changes at once and goes back if the server refuses. */
function PreparedToggle({ order }: { order: AdminOrderRow }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useOptimistic(order.status);
  if (!isPreparable(order)) return <span className="text-muted-foreground">—</span>;
  const prepared = status === "processing";
  return (
    <Checkbox
      checked={prepared}
      disabled={pending}
      aria-label={`${order.number} бэлдсэн`}
      onChange={() =>
        start(async () => {
          const next = prepared ? "paid" : "processing";
          setStatus(next);
          const r = await setOrderStatus(order.id, order.status, next).catch(offline);
          if ("error" in r) toast.error(r.error);
          else toast.success(prepared ? `${order.number} захиалгыг бэлдэгдээгүй болгож буцаалаа.` : `${order.number} захиалгыг бэлдсэн гэж тэмдэглэлээ.`);
        })
      }
    />
  );
}
