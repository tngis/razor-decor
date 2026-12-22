import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge, PicturePlaceholder } from "@/components/ui/misc";
import { formatDeliveryDay } from "@/lib/delivery";
import { formatDate, formatMNT } from "@/lib/format";
import { signAccess } from "@/lib/otp";
import { OrderStepper } from "./order-stepper";
import type { OrderSummary } from "./queries";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "./status";

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {orders.map((o) => {
        const extra = o.lineCount - o.thumbs.length;
        return (
          <li key={o.id} className="flex flex-col gap-4 rounded border p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-semibold">{o.number}</span>
                <span className="text-sm text-muted-foreground">
                  {formatDate(o.createdAt)} · {o.itemCount} ширхэг
                  {o.deliverOn ? ` · Хүргэх: ${formatDeliveryDay(o.deliverOn)}` : o.deliveryMethod === "pickup" ? " · Очиж авна" : ""}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                {o.status === "pending_payment" ? <Badge tone="warning">Төлөөгүй</Badge> : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {o.thumbs.map((src, i) =>
                src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={src} alt="" className="size-14 rounded bg-photo object-cover" />
                ) : (
                  <PicturePlaceholder key={i} label="" className="size-14" />
                ),
              )}
              {extra > 0 ? <span className="text-sm text-muted-foreground">ба бусад {extra}</span> : null}
            </div>
            <OrderStepper status={o.status} pickup={o.deliveryMethod === "pickup"} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
              <span className="text-[15px]">
                Нийт дүн <strong>{formatMNT(o.total)}</strong>
              </span>
              <div className="flex gap-2">
                {o.status === "pending_payment" ? (
                  <Button size="sm" asChild>
                    <Link href={`/order/${o.id}/pay?t=${signAccess("order", o.id)}`}>Төлбөр төлөх</Link>
                  </Button>
                ) : null}
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/account/orders/${o.id}`}>Дэлгэрэнгүй</Link>
                </Button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
