"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/misc";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/features/orders/status";
import { formatDayChip } from "@/lib/delivery";
import { formatDateTime, formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { setOrderStatus } from "./actions";
import { DesktopTable, MobileCard, MobileCards } from "./ui/responsive-list";
import type { AdminOrderRow, AdminOrderSort } from "./orders/queries";

export type { AdminOrderRow };

type SortLink = (col: AdminOrderSort) => { href: string; arrow: string | null };

const PREPARABLE = new Set(["paid", "processing"]);

export function OrdersTable({ rows, sortLink }: { rows: AdminOrderRow[]; sortLink: Record<AdminOrderSort, { href: string; arrow: string | null }> }) {
  const link: SortLink = (c) => sortLink[c];
  return (
    <>
      <DesktopTable>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <Th sort={link("number")}>Дугаар</Th>
              <Th sort={link("created")}>Огноо</Th>
              <Th sort={link("deliver")}>Хүргэх өдөр</Th>
              <Th sort={link("name")}>Хэрэглэгч</Th>
              <th className="px-3 py-3 font-semibold">Утас</th>
              <th className="px-3 py-3 font-semibold">Бүс</th>
              <Th sort={link("total")} className="text-right">
                Дүн
              </Th>
              <th className="px-3 py-3 font-semibold">Төлбөр</th>
              <th className="px-3 py-3 font-semibold">Төлөв</th>
              <th className="px-3 py-3 text-center font-semibold">Бэлдсэн</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-muted/50">
                <td className="whitespace-nowrap px-3 py-2.5">
                  <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold underline-offset-4 hover:underline">
                    {o.number}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">{formatDateTime(o.createdAt)}</td>
                <td className="whitespace-nowrap px-3 py-2.5">{deliveryCell(o)}</td>
                <td className="px-3 py-2.5">
                  {o.customerName}
                  {o.guest ? <span className="ml-1 text-xs text-muted-foreground">(зочин)</span> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5">{o.phone}</td>
                <td className="px-3 py-2.5">{o.zone ? <span className="inline-flex size-6 items-center justify-center rounded-full border text-xs font-semibold">{o.zone}</span> : "—"}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{formatMNT(o.total)}</td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <PaymentBadge row={o} />
                </td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <PreparedToggle row={o} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DesktopTable>

      <MobileCards label="Захиалгын жагсаалт">
        {rows.map((o) => (
          <MobileCard key={o.id}>
            <Link href={`/admin/orders/${o.id}`} className="flex flex-col gap-2">
              <span className="flex items-center justify-between gap-3">
                <span className="font-mono font-semibold">{o.number}</span>
                <span className="font-semibold tabular-nums">{formatMNT(o.total)}</span>
              </span>
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate">
                    {o.customerName}
                    {o.guest ? <span className="text-xs text-muted-foreground"> (зочин)</span> : null}
                  </span>
                  <span className="block text-xs text-muted-foreground">{o.phone}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted-foreground">
                  {formatDateTime(o.createdAt)}
                  <span className="block">
                    {o.zone ? `${o.zone} бүс · ` : ""}
                    {deliveryCell(o)}
                  </span>
                </span>
              </span>
              <span className="flex flex-wrap gap-1.5">
                <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                <PaymentBadge row={o} />
              </span>
            </Link>
            {/* Outside the link: a tap on the box must not open the order. */}
            {PREPARABLE.has(o.status) ? (
              <label className="flex min-h-11 items-center gap-3 border-t pt-3">
                <PreparedToggle row={o} />
                Бэлдсэн
              </label>
            ) : null}
          </MobileCard>
        ))}
      </MobileCards>
    </>
  );
}

function deliveryCell(o: AdminOrderRow) {
  if (o.deliveryMethod === "pickup") return "Очиж авна";
  return o.deliverOn ? formatDayChip(o.deliverOn) : "—";
}

/** Badges only where someone has to act (Vonscent): unpaid, and cancelled-after-payment (refund). */
function PaymentBadge({ row }: { row: AdminOrderRow }) {
  if (row.status === "cancelled" && row.paid) return <Badge tone="danger">Буцаах шаардлагатай</Badge>;
  if (!row.paid) return row.status === "cancelled" ? <span className="text-muted-foreground">—</span> : <Badge tone="warning">Төлөөгүй</Badge>;
  return <span className="text-muted-foreground">Төлсөн</span>;
}

/** «Бэлдсэн» = paid ⇄ processing, optimistic with rollback on error. */
function PreparedToggle({ row }: { row: AdminOrderRow }) {
  const [pending, start] = useTransition();
  const [status, setOptimistic] = useOptimistic(row.status);
  if (!PREPARABLE.has(row.status)) return <span className="text-muted-foreground">—</span>;
  const prepared = status === "processing";
  return (
    <input
      type="checkbox"
      className={cn("size-5 cursor-pointer accent-foreground", pending && "opacity-60")}
      checked={prepared}
      disabled={pending}
      aria-label={`${row.number} бэлдсэн`}
      onChange={() =>
        start(async () => {
          const next = prepared ? "paid" : "processing";
          setOptimistic(next);
          const r = await setOrderStatus(row.id, next);
          if ("error" in r) toast.error(r.error);
          else toast.success(prepared ? `${row.number} захиалгыг бэлдэгдээгүй болгож буцаалаа.` : `${row.number} захиалгыг бэлдсэн гэж тэмдэглэлээ.`);
        })
      }
    />
  );
}

function Th({ sort, children, className }: { sort: { href: string; arrow: string | null }; children: React.ReactNode; className?: string }) {
  return (
    <th className={cn("whitespace-nowrap px-3 py-3 font-semibold", className)}>
      <Link href={sort.href} className="inline-flex items-center gap-1 hover:underline" scroll={false}>
        {children}
        {sort.arrow ? <span aria-hidden>{sort.arrow}</span> : null}
      </Link>
    </th>
  );
}
