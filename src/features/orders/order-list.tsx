import Link from "next/link";
import { Badge, PicturePlaceholder } from "@/components/ui/misc";
import { formatDate, formatMNT } from "@/lib/format";
import type { OrderSummary } from "./queries";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "./status";

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center gap-4 rounded border p-4 hover:border-foreground">
            <div className="flex -space-x-3">
              {o.thumbs.map((src, i) =>
                src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={src} alt="" className="size-12 rounded border-2 border-background object-cover" />
                ) : (
                  <PicturePlaceholder key={i} label="" className="size-12 border-2 border-background" />
                ),
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{o.number}</span>
              <span className="text-sm text-muted-foreground">
                {formatDate(o.createdAt)} · {o.itemCount} бараа
              </span>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="font-semibold">{formatMNT(o.total)}</span>
              <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
