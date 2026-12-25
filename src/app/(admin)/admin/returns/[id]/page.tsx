import { Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { RETURN_STATUS_LABEL, RETURN_STATUS_TONE, type ReturnStatus } from "@/features/admin/moderation/labels";
import { ReturnActions } from "@/features/admin/moderation/return-actions";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { ORDER_TONE } from "@/features/admin/orders/status-tone";
import { BackLink } from "@/features/admin/ui/back-link";
import { Badge } from "@/features/admin/ui/badge";
import { Card } from "@/features/admin/ui/card";
import { ContactRow, ContactRows, DetailColumns, DetailHeader, Fact } from "@/features/admin/ui/detail";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDate, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "Буцаалт" };

type OrderEmbed = { id: string; number: string; customer_name: string; phone: string; status: OrderStatus; total: number; created_at: string; user_id: string | null } | null;

const moment = (at: string) => formatDate(at, "yyyy.MM.dd · HH:mm");

export default async function AdminReturnDetail({ params }: PageProps<"/admin/returns/[id]">) {
  await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("return_requests")
    .select("id, order_id, item_ids, reason, images, status, admin_note, created_at, updated_at, orders(id, number, customer_name, phone, status, total, created_at, user_id)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const order = r.orders as unknown as OrderEmbed;
  const status = r.status as ReturnStatus;
  const itemIds = (r.item_ids as string[] | null) ?? [];
  const imagePaths = (r.images as string[] | null) ?? [];

  const [{ data: items }, signed] = await Promise.all([
    itemIds.length
      ? supabase.from("order_items").select("id, product_name, variant_label, sku, unit_price, quantity, line_total, customization").in("id", itemIds).eq("order_id", r.order_id)
      : Promise.resolve({ data: [] as never[] }),
    signCustomerUploads(imagePaths),
  ]);
  const images = imagePaths.map((p) => signed.get(p)).filter((u): u is string => !!u);
  const lines = items ?? [];
  const total = lines.reduce((s, i) => s + (i.line_total as number), 0);

  return (
    <div className="space-y-6">
      <BackLink href="/admin/returns">Буцаалтууд</BackLink>

      <DetailHeader title={`Буцаалт${order ? ` ${order.number}` : ""}`} tone={RETURN_STATUS_TONE[status]} status={RETURN_STATUS_LABEL[status]}>
        <Fact label="Илгээсэн">
          <span className="tabular-nums">{moment(r.created_at)}</span>
        </Fact>
        {status !== "requested" ? (
          <Fact label="Шийдсэн">
            <span className="tabular-nums">{moment(r.updated_at)}</span>
          </Fact>
        ) : null}
        <Fact label="Барааны дүн">
          <span className="font-semibold tabular-nums">{formatMNT(total)}</span>
        </Fact>
      </DetailHeader>

      <DetailColumns
        main={
          <>
            <Card className="overflow-hidden text-sm max-lg:order-1">
              <h2 className="sr-only">Буцаах бараа</h2>
              <ol className="[&>li:nth-child(even)]:bg-secondary/60">
                {lines.map((i, n) => (
                  <li key={i.id} className="flex gap-3 p-4">
                    <span className="shrink-0 tabular-nums text-muted-foreground">{n + 1}.</span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                        {i.product_name}
                        {i.customization ? <Badge tone="warning">Хувийн тохиргоотой</Badge> : null}
                      </p>
                      {i.variant_label || i.sku ? <p className="text-muted-foreground">{[i.variant_label, i.sku].filter(Boolean).join(" · ")}</p> : null}
                      <p className="tabular-nums text-muted-foreground">
                        {formatMNT(i.unit_price)} × {i.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums">{formatMNT(i.line_total)}</span>
                  </li>
                ))}
              </ol>
              <div className="space-y-1 p-4 pt-3">
                {lines.length < itemIds.length ? <p className="text-danger">{itemIds.length - lines.length} бараа захиалгаас олдсонгүй.</p> : null}
                <p className="flex justify-between gap-3 font-semibold">
                  <span>Нийт</span>
                  <span className="tabular-nums">{formatMNT(total)}</span>
                </p>
                <p className="text-xs text-muted-foreground">Ашигласан оноо, хүргэлтийн төлбөр тооцоогүй дүн.</p>
              </div>
            </Card>

            <Card className="space-y-4 p-5 text-sm max-lg:order-2">
              <h2 className="font-medium">Шалтгаан</h2>
              <p className="whitespace-pre-line wrap-anywhere">{r.reason}</p>
              {images.length ? (
                <ul className="flex flex-wrap gap-3">
                  {images.map((src, n) => (
                    <li key={src}>
                      <a href={src} target="_blank" rel="noreferrer" className="block size-28 overflow-hidden rounded-lg bg-secondary">
                        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                        <img src={src} alt={`Зураг ${n + 1}`} className="size-full object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </Card>

            {order ? (
              <Card className="p-5 text-sm max-lg:order-4">
                <h2 className="font-medium">Захиалга ба харилцагч</h2>
                <p className="mt-1 text-muted-foreground">{order.customer_name}</p>
                <ContactRows>
                  <ContactRow icon={Phone} label="Утас" copy={order.phone}>
                    <a href={`tel:${order.phone}`} className="tabular-nums underline-offset-4 hover:underline">
                      {order.phone}
                    </a>
                  </ContactRow>
                </ContactRows>
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Link href={`/admin/orders/${order.id}`} className="font-mono underline-offset-4 hover:underline">
                    {order.number} →
                  </Link>
                  <Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
                  <span className="tabular-nums text-muted-foreground">
                    {formatMNT(order.total)} · {moment(order.created_at)}
                  </span>
                </div>
                {order.user_id ? (
                  <Link href={`/admin/customers/${order.user_id}`} className="mt-3 inline-block underline-offset-4 hover:underline">
                    Бүртгэлтэй харилцагчийн хуудас →
                  </Link>
                ) : null}
              </Card>
            ) : null}
          </>
        }
        aside={
          <Card className="space-y-4 p-5 max-lg:order-3">
            <h2 className="font-medium">Шийдвэр</h2>
            {r.admin_note ? (
              <div className="space-y-1 text-sm">
                <h3 className="text-xs text-muted-foreground">Тэмдэглэл</h3>
                <p className="whitespace-pre-line wrap-anywhere">{r.admin_note}</p>
              </div>
            ) : null}
            <ReturnActions key={status} id={r.id} status={status} />
            <p className="text-xs text-muted-foreground">
              Энэ хуудас зөвхөн хүсэлтийн төлөвийг өөрчилнө. Мөнгө, барааны үлдэгдэл, оноо, захиалгын «{ORDER_STATUS_LABEL.returned}» төлөвийг гараар хийнэ.
            </p>
          </Card>
        }
      />
    </div>
  );
}
