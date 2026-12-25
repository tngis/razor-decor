import { Star } from "lucide-react";
import Link from "next/link";
import { CNC_TONE, ORDER_TONE } from "@/features/admin/orders/status-tone";
import { Badge } from "@/features/admin/ui/badge";
import { FilterChip } from "@/features/admin/ui/filter-chip";
import { CNC_STATUS_LABEL, ORDER_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime, formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LEDGER_KINDS, REASON_LABEL, formatDelta, formatPoints, ledgerKindOf, type LedgerKind } from "./labels";
import type { CustomerDetail } from "./queries";
import { isRefundDue } from "./summary";

const LIST = "divide-y divide-hairline text-sm";
const QUIET_LINK = "text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";
export const ORDERS_PER_PAGE = 20;

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-sm text-muted-foreground">{children}</p>;
}

function OrderBadges({ order: o, className }: { order: CustomerDetail["orders"][number]; className?: string }) {
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      <Badge tone={ORDER_TONE[o.status]} className="whitespace-nowrap">
        {ORDER_STATUS_LABEL[o.status]}
      </Badge>
      {isRefundDue(o) ? <Badge tone="danger">Буцаах</Badge> : null}
    </span>
  );
}

/** A change of points, green or red. */
export function Delta({ value }: { value: number }) {
  return <span className={cn("shrink-0 tabular-nums", value >= 0 ? "text-success" : "text-danger")}>{formatDelta(value)}</span>;
}

export function OrdersPanel({ orders, page, pageHref, phone }: { orders: CustomerDetail["orders"]; page: number; pageHref: (page: number) => string; phone: string | null }) {
  if (!orders.length) return <Empty>Захиалга алга.</Empty>;
  const pages = Math.ceil(orders.length / ORDERS_PER_PAGE);
  const current = Math.min(Math.max(page, 1), pages);
  const rows = orders.slice((current - 1) * ORDERS_PER_PAGE, current * ORDERS_PER_PAGE);
  return (
    <>
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm [&_tr>:first-child]:pl-0 [&_tr>:last-child]:pr-0">
          <caption className="sr-only">Энэ харилцагчийн захиалгын түүх</caption>
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-2 py-1 font-medium">Захиалга</th>
              <th className="px-2 py-1 font-medium max-sm:hidden">Огноо</th>
              <th className="px-2 py-1 font-medium max-sm:hidden">Төлөв</th>
              <th className="px-2 py-1 text-right font-medium">Дүн</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const items = o.items.map((i) => (i.quantity > 1 ? `${i.product_name} ×${i.quantity}` : i.product_name));
              return (
                <tr key={o.id} className="border-t border-hairline align-top">
                  <th scope="row" className="p-2 text-left font-normal">
                    <Link href={`/admin/orders/${o.id}`} className="whitespace-nowrap font-mono underline-offset-4 hover:underline">
                      {o.number}
                    </Link>
                    <span className="block whitespace-nowrap text-xs tabular-nums text-muted-foreground sm:hidden">{formatDateTime(o.created_at)}</span>
                    {items.length ? (
                      <span className="line-clamp-2 max-w-[28ch] text-xs text-muted-foreground sm:max-w-[40ch]" title={items.join(" · ")}>
                        {items.slice(0, 3).join(" · ")}
                        {items.length > 3 ? ` · +${items.length - 3}` : ""}
                      </span>
                    ) : null}
                  </th>
                  <td className="whitespace-nowrap p-2 tabular-nums text-muted-foreground max-sm:hidden">{formatDateTime(o.created_at)}</td>
                  <td className="p-2 max-sm:hidden">
                    <OrderBadges order={o} />
                  </td>
                  <td className="whitespace-nowrap p-2 text-right">
                    <span className="font-medium tabular-nums">{formatMNT(o.total)}</span>
                    <OrderBadges order={o} className="mt-1 justify-end sm:hidden" />
                    {o.points_earned || o.points_used ? (
                      <span className="block text-xs tabular-nums text-muted-foreground">
                        {[o.points_earned ? `+${formatPoints(o.points_earned)}` : "", o.points_used ? `−${formatPoints(o.points_used)}` : ""].filter(Boolean).join(" / ")} оноо
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <nav aria-label="Захиалгын хуудас" className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        {pages > 1 ? (
          <span className="flex items-center gap-3">
            {current > 1 ? (
              <Link href={pageHref(current - 1)} scroll={false} className={QUIET_LINK}>
                ← Өмнөх
              </Link>
            ) : null}
            <span className="tabular-nums text-muted-foreground">
              {current} / {pages}
            </span>
            {current < pages ? (
              <Link href={pageHref(current + 1)} scroll={false} className={QUIET_LINK}>
                Дараах →
              </Link>
            ) : null}
          </span>
        ) : (
          <span />
        )}
        {phone ? (
          <Link href={`/admin/orders?q=${encodeURIComponent(phone)}`} className={QUIET_LINK}>
            Захиалгын жагсаалтаас харах
          </Link>
        ) : null}
      </nav>
    </>
  );
}

export function CncPanel({ requests }: { requests: CustomerDetail["cnc"] }) {
  if (!requests.length) return <Empty>CNC хүсэлт алга.</Empty>;
  return (
    <ul className={LIST}>
      {requests.map((c) => (
        <li key={c.id} className="flex items-start justify-between gap-3 py-2">
          <span className="min-w-0">
            <Link href={`/admin/cnc/${c.id}`} className="font-mono underline-offset-4 hover:underline">
              {c.number}
            </Link>
            <span className="block text-xs text-muted-foreground">
              {c.material} · {c.quantity} ш · <span className="tabular-nums">{formatDateTime(c.created_at)}</span>
            </span>
          </span>
          <span className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
            {c.quote_amount ? <span className="font-medium tabular-nums">{formatMNT(c.quote_amount)}</span> : null}
            <Badge tone={CNC_TONE[c.status]}>{CNC_STATUS_LABEL[c.status]}</Badge>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PointsPanel({
  ledger,
  error,
  staffNames,
  orderNumbers,
  kind,
  kindHref,
}: {
  ledger: CustomerDetail["ledger"];
  error: string | null;
  staffNames: CustomerDetail["staffNames"];
  orderNumbers: ReadonlyMap<string, string>;
  kind: LedgerKind;
  kindHref: (kind: LedgerKind) => string;
}) {
  if (error)
    return (
      <p role="alert" className="text-sm text-danger">
        Онооны түүхийг ачаалж чадсангүй. Хуудсыг дахин ачаална уу.
      </p>
    );
  if (!ledger.length) return <Empty>Онооны түүх алга.</Empty>;
  const count = (k: LedgerKind) => (k === "all" ? ledger.length : ledger.filter((l) => ledgerKindOf(l.reason) === k).length);
  const rows = kind === "all" ? ledger : ledger.filter((l) => ledgerKindOf(l.reason) === kind);
  return (
    <>
      <div className="no-scrollbar relative -mx-5 mb-3 flex gap-1 overflow-x-auto px-5">
        {LEDGER_KINDS.filter((k) => k.key === "all" || k.key === kind || count(k.key)).map((k) => (
          <FilterChip key={k.key} label={k.label} href={kindHref(k.key)} active={k.key === kind} count={count(k.key)} />
        ))}
      </div>
      {rows.length ? (
        <ul className={LIST}>
          {rows.map((l) => {
            const by = l.createdBy ? staffNames.get(l.createdBy) : undefined;
            const order = l.orderId ? (orderNumbers.get(l.orderId) ?? l.note ?? "захиалга") : null;
            return (
              <li key={l.id} className="flex items-start justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block">{REASON_LABEL[l.reason] ?? l.reason}</span>
                  {/* Most entries of an order carry only its number, which is the link below. */}
                  {l.note && l.note !== order ? <span className="block text-xs wrap-anywhere">{l.orderId ? l.note : `«${l.note}»`}</span> : null}
                  <span className="block text-xs text-muted-foreground">
                    {l.orderId ? (
                      <>
                        <Link href={`/admin/orders/${l.orderId}`} className="font-mono underline-offset-4 hover:text-foreground hover:underline">
                          {order}
                        </Link>
                        {" · "}
                      </>
                    ) : null}
                    {l.createdBy ? `${by?.fullName || by?.phone || "Ажилтан"} · ` : ""}
                    <span className="tabular-nums">{formatDateTime(l.createdAt)}</span>
                  </span>
                </span>
                <Delta value={l.delta} />
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Гүйлгээ алга.</Empty>
      )}
    </>
  );
}

export function ReviewsPanel({ reviews }: { reviews: CustomerDetail["reviews"] }) {
  if (!reviews.length) return <Empty>Сэтгэгдэл бичээгүй.</Empty>;
  return (
    <>
      <ul className={LIST}>
        {reviews.map((r) => (
          <li key={r.id} className="space-y-1 py-2">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                {/* A hidden product has no page in the shop. */}
                {r.product?.is_active ? (
                  <Link href={`/products/${r.product.slug}`} className="underline-offset-4 hover:underline">
                    {r.product.name}
                  </Link>
                ) : (
                  (r.product?.name ?? "—")
                )}
                <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-muted-foreground" aria-label={`${r.rating} од`}>
                  <Star className="size-3 fill-current" aria-hidden />
                  {r.rating}
                </span>
              </span>
              <Badge tone={r.status === "hidden" ? "warning" : "success"} className="shrink-0">
                {r.status === "hidden" ? "Нуусан" : "Нийтэлсэн"}
              </Badge>
            </div>
            {r.body ? <p className="whitespace-pre-line text-xs text-muted-foreground">{r.body}</p> : null}
            <p className="text-xs tabular-nums text-muted-foreground">{formatDateTime(r.createdAt)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs">
        <Link href="/admin/reviews" className={QUIET_LINK}>
          Сэтгэгдлийн хуудас руу
        </Link>
      </p>
    </>
  );
}
