import { Badge, PicturePlaceholder } from "@/components/ui/misc";
import { logoSummary } from "@/features/plate/logo-presets";
import { formatAddress } from "@/features/checkout/address";
import { formatDeliveryDay } from "@/lib/delivery";
import { formatDateTime, formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderView } from "./queries";
import { ORDER_FLOW, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "./status";

export function OrderTimeline({ order }: { order: OrderView }) {
  const terminal = order.status === "cancelled" || order.status === "returned";
  const reached = new Set(order.events.map((e) => e.status));
  const at = (s: string) => order.events.find((e) => e.status === s)?.createdAt;
  return (
    <ol className="flex flex-col gap-0" aria-label="Захиалгын явц">
      {ORDER_FLOW.map((s, i) => {
        const done = reached.has(s) || ORDER_FLOW.indexOf(order.status) >= i;
        const current = order.status === s;
        return (
          <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
            {i < ORDER_FLOW.length - 1 ? (
              <span className={cn("absolute left-[11px] top-6 h-full w-0.5", done && !terminal ? "bg-foreground" : "bg-border")} aria-hidden />
            ) : null}
            <span
              className={cn(
                "relative z-10 mt-0.5 size-6 shrink-0 rounded-full border-2",
                done ? "border-foreground bg-foreground" : "border-border-strong bg-background",
                current && "ring-4 ring-foreground/15",
              )}
              aria-hidden
            />
            <div className="flex flex-col">
              <span className={cn("font-medium", !done && "text-muted-foreground")}>
                {ORDER_STATUS_LABEL[s]}
                {current ? <span className="sr-only"> (одоогийн төлөв)</span> : null}
              </span>
              {at(s) ? <span className="text-[13px] text-muted-foreground">{formatDateTime(at(s)!)}</span> : null}
            </div>
          </li>
        );
      })}
      {terminal ? (
        <li className="mt-4 rounded bg-muted p-4 text-sm">
          <strong>{ORDER_STATUS_LABEL[order.status]}</strong>
          {order.events.findLast((e) => e.status === order.status)?.note ? ` · ${order.events.findLast((e) => e.status === order.status)?.note}` : ""}
        </li>
      ) : null}
    </ol>
  );
}

export function OrderDetail({ order, actions }: { order: OrderView; actions?: React.ReactNode }) {
  const a = order.shippingAddress;
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={ORDER_STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
          <span className="text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</span>
        </div>
        {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Бараа</h2>
          <ul className="divide-y rounded border">
            {order.items.map((i) => (
              <li key={i.id} className="flex gap-4 p-4">
                {i.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.imageUrl} alt="" className="size-16 rounded bg-photo object-cover" />
                ) : (
                  <PicturePlaceholder label="" className="size-16" />
                )}
                <div className="flex flex-1 flex-col text-sm">
                  <span className="font-semibold">{i.productName}</span>
                  {i.variantLabel ? <span className="text-muted-foreground">{i.variantLabel}</span> : null}
                  {i.customization ? (
                    <span className="text-muted-foreground">
                      “{i.customization.mainText}”{i.customization.subText ? ` · ${i.customization.subText}` : ""}
                      {logoSummary(i.customization) ? ` · ${logoSummary(i.customization)}` : ""}
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">
                    {formatMNT(i.unitPrice)} × {i.quantity}
                  </span>
                </div>
                <span className="font-semibold">{formatMNT(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-1 text-[15px]">
            <h2 className="mb-1 text-xl font-semibold">Хүргэлт</h2>
            {order.deliveryMethod === "pickup" || a.pickup ? (
              <span className="font-medium">Үйлдвэрээс очиж авна</span>
            ) : order.deliverOn ? (
              <span>
                <span className="text-muted-foreground">Хүргэх өдөр: </span>
                <span className="font-medium">{formatDeliveryDay(order.deliverOn)}</span>
              </span>
            ) : null}
            <span>{order.customerName} · {order.phone}</span>
            {!a.pickup && order.deliveryMethod !== "pickup" ? <span>{formatAddress(a)}</span> : null}
            {a.note ? <span className="text-muted-foreground">{a.note}</span> : null}
            {order.note ? (
              <span className="text-muted-foreground">
                {a.remote ? "Унаа явах газар" : "Тэмдэглэл"}: {order.note}
              </span>
            ) : null}
          </div>
          <dl className="flex flex-col gap-1.5 text-[15px]">
            <h2 className="mb-1 text-xl font-semibold">Төлбөр</h2>
            <div className="flex justify-between"><dt>Дэд дүн</dt><dd>{formatMNT(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Хүргэлт</dt><dd>{order.deliveryFee ? formatMNT(order.deliveryFee) : "Үнэгүй"}</dd></div>
            {order.pointsUsed ? <div className="flex justify-between"><dt>Оноо</dt><dd>−{formatMNT(order.pointsUsed)}</dd></div> : null}
            <div className="flex justify-between font-bold"><dt>Нийт</dt><dd>{formatMNT(order.total)}</dd></div>
            {order.pointsEarned ? <div className="flex justify-between text-muted-foreground"><dt>Цуглуулсан оноо</dt><dd>+{order.pointsEarned}</dd></div> : null}
          </dl>
        </section>
      </div>
      <aside className="h-fit rounded border p-6">
        <h2 className="mb-5 text-xl font-semibold">Явц</h2>
        <OrderTimeline order={order} />
      </aside>
    </div>
  );
}
