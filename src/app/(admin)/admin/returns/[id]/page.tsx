import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/misc";
import { RETURN_STATUS_LABEL, RETURN_STATUS_TONE, type ReturnStatus } from "@/features/admin/moderation/labels";
import { ReturnActions } from "@/features/admin/moderation/return-actions";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "Буцаалт" };

type OrderEmbed = { id: string; number: string; customer_name: string; phone: string; status: OrderStatus; total: number; created_at: string } | null;

export default async function AdminReturnDetail({ params }: PageProps<"/admin/returns/[id]">) {
  await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("return_requests")
    .select("id, order_id, item_ids, reason, images, status, admin_note, created_at, updated_at, orders(id, number, customer_name, phone, status, total, created_at)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const order = r.orders as unknown as OrderEmbed;
  const status = r.status as ReturnStatus;
  const itemIds = (r.item_ids as string[]) ?? [];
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
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        <Link href="/admin/returns" className="text-sm text-muted-foreground hover:underline">← Буцаалтууд</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold">Буцаалт {order ? order.number : ""}</h1>
          <Badge tone={RETURN_STATUS_TONE[status]}>{RETURN_STATUS_LABEL[status]}</Badge>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
          <dt className="text-muted-foreground">Захиалга</dt>
          <dd>
            {order ? (
              <>
                <Link href={`/admin/orders/${order.id}`} className="font-semibold underline underline-offset-4">{order.number}</Link>
                <span className="text-muted-foreground"> · {ORDER_STATUS_LABEL[order.status]} · {formatMNT(order.total)} · {formatDateTime(order.created_at)}</span>
              </>
            ) : "—"}
          </dd>
          <dt className="text-muted-foreground">Харилцагч</dt>
          <dd>
            {order ? (
              <>
                {order.customer_name} · <a href={`tel:${order.phone}`} className="font-semibold underline underline-offset-4">{order.phone}</a>
              </>
            ) : "—"}
          </dd>
          <dt className="text-muted-foreground">Илгээсэн</dt><dd>{formatDateTime(r.created_at)}</dd>
          {r.updated_at !== r.created_at ? <><dt className="text-muted-foreground">Шинэчилсэн</dt><dd>{formatDateTime(r.updated_at)}</dd></> : null}
        </dl>

        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Буцаах бараа</h2>
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>{["Бараа", "SKU", "Үнэ", "Тоо", "Дүн"].map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y">
                {lines.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-3">
                      {i.product_name}
                      {i.variant_label ? <span className="text-muted-foreground"> ({i.variant_label})</span> : null}
                      {i.customization ? <Badge tone="warning" className="ml-2">Хувийн тохиргоотой</Badge> : null}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{i.sku ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatMNT(i.unit_price)}</td>
                    <td className="px-4 py-3">{i.quantity}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatMNT(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
              {lines.length ? (
                <tfoot>
                  <tr className="border-t font-semibold">
                    <td className="px-4 py-3" colSpan={4}>Нийт (хөнгөлөлт, хүргэлт тооцоогүй)</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatMNT(total)}</td>
                  </tr>
                </tfoot>
              ) : null}
            </table>
            {lines.length < itemIds.length ? (
              <p className="p-4 text-sm text-danger">{itemIds.length - lines.length} бараа захиалгаас олдсонгүй.</p>
            ) : null}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Шалтгаан</h2>
          <p className="whitespace-pre-line rounded bg-muted p-4">{r.reason}</p>
        </section>

        {images.length ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">Зураг</h2>
            <div className="flex flex-wrap gap-3">
              {images.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="block size-28 overflow-hidden rounded border">
                  {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                  <img src={src} alt={`Зураг ${i + 1}`} className="size-full object-cover" />
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {r.admin_note ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">Админы тэмдэглэл</h2>
            <p className="whitespace-pre-line rounded border p-4">{r.admin_note}</p>
          </section>
        ) : null}
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded border p-5">
        <h2 className="text-xl font-semibold">Шийдвэр</h2>
        <ReturnActions id={r.id} status={status} />
        {status === "rejected" || status === "completed" ? (
          <p className="text-sm text-muted-foreground">Энэ хүсэлт {RETURN_STATUS_LABEL[status].toLowerCase()} төлөвтэй.</p>
        ) : null}
        <p className="border-t pt-4 text-[13px] text-muted-foreground">
          Мөнгө буцаалт, барааны үлдэгдэл, loyalty оноо болон захиалгын «{ORDER_STATUS_LABEL.returned}» төлөвийг гараар хийнэ. Энэ хуудас зөвхөн хүсэлтийн төлөвийг өөрчилнө.
        </p>
      </aside>
    </div>
  );
}
