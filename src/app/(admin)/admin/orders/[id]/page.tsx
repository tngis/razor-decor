import Link from "next/link";
import { logoSummary } from "@/features/plate/logo-presets";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge, PicturePlaceholder } from "@/components/ui/misc";
import { AdminNoteButton, CopyRow } from "@/features/admin/orders/order-detail-widgets";
import { OrderStatusControl } from "@/features/admin/orders/order-status-control";
import { formatAddress } from "@/features/checkout/address";
import { getDeliveryConfig } from "@/features/checkout/queries";
import { getOrderView } from "@/features/orders/queries";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDeliveryDay } from "@/lib/delivery";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { PlateLogoAsset } from "@/features/admin/orders/plate-logo-asset";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/admin/orders/[id]">) {
  return { title: `Захиалга · ${(await params).id.slice(0, 8)}` };
}

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const profile = await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const [order, { data: note }, { data: payments }, config] = await Promise.all([
    getOrderView(id),
    supabase.from("order_admin_notes").select("note, updated_at").eq("order_id", id).maybeSingle(),
    supabase.from("payments").select("id, provider, amount, status, paid_at, invoice_id, created_at").eq("order_id", id).order("created_at"),
    getDeliveryConfig(),
  ]);
  if (!order) notFound();

  // Customer-uploaded logo pictures live in the private bucket: hand staff short-lived links.
  const logoFiles = new Map<string, { view: string | null; download: string | null }>();
  await Promise.all(
    order.items
      .filter((i) => i.customization?.logoPath)
      .map(async (i) => {
        const bucket = createAdminClient().storage.from("customer-uploads");
        const path = i.customization!.logoPath!;
        const [view, dl] = await Promise.all([
          bucket.createSignedUrl(path, 3600),
          bucket.createSignedUrl(path, 3600, { download: `${order.number}-logo.${path.split(".").pop() ?? "png"}` }),
        ]);
        logoFiles.set(i.id, { view: view.data?.signedUrl ?? null, download: dl.data?.signedUrl ?? null });
      }),
  );

  const a = order.shippingAddress;
  const pickup = order.deliveryMethod === "pickup" || !!a.pickup;
  const paid = !!order.paidAt;
  const refundDue = order.status === "cancelled" && paid;
  const zone = config.shipping.zones.find((z) => z.code === order.shipZone);
  const addressText = formatAddress(a);
  const noteLabel = a.remote ? "Унаа явах газар" : "Тэмдэглэл";

  return (
    <div className="flex flex-col gap-5 pb-20">
      <Link href="/admin/orders" className="text-sm text-muted-foreground hover:underline">
        ← Захиалгууд
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-3xl font-bold">{order.number}</h1>
        <Badge tone={ORDER_STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
        {paid ? <Badge tone="success">Төлсөн</Badge> : order.status !== "cancelled" ? <Badge tone="warning">Төлөөгүй</Badge> : null}
        {order.userId ? null : <Badge tone="neutral">Зочин</Badge>}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded border px-4 py-3 text-sm">
        <span>
          <span className="text-muted-foreground">Захиалсан </span>
          {formatDateTime(order.createdAt)}
        </span>
        <span>
          <span className="text-muted-foreground">{pickup ? "Хүлээн авах " : "Хүргэх өдөр "}</span>
          <strong>{pickup ? "Үйлдвэрээс очиж авна" : order.deliverOn ? formatDeliveryDay(order.deliverOn) : "—"}</strong>
        </span>
        {zone ? (
          <span>
            <span className="text-muted-foreground">Бүс </span>
            {zone.name}
          </span>
        ) : null}
      </div>

      {refundDue ? (
        <div className="rounded border border-danger bg-danger/10 p-4 text-sm">
          <strong className="text-danger">Мөнгө буцаах шаардлагатай: {formatMNT(order.total)}</strong>
          <p className="mt-1 text-muted-foreground">Төлөгдсөн захиалга цуцлагдсан. {order.phone} дугаараар холбогдож дансаа авна уу.</p>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded border">
            <h2 className="border-b px-4 py-3 font-semibold">Бараа ({order.items.reduce((s, i) => s + i.quantity, 0)} ш)</h2>
            <ol>
              {order.items.map((i, n) => (
                <li key={i.id} className={cn("flex gap-3 px-4 py-3 text-sm", n % 2 === 1 && "bg-muted/40")}>
                  <span className="w-5 shrink-0 pt-1 text-muted-foreground">{n + 1}.</span>
                  {i.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.imageUrl} alt="" className="size-14 shrink-0 rounded object-cover" />
                  ) : (
                    <PicturePlaceholder label="" className="size-14" />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{i.productName}</span>
                    {i.variantLabel ? <span className="text-muted-foreground">{i.variantLabel}</span> : null}
                    {i.customization ? (
                      <span className="text-muted-foreground">
                        Бичвэр: “{i.customization.mainText}”{i.customization.subText ? ` · ${i.customization.subText}` : ""}
                        {logoSummary(i.customization) ? ` · ${logoSummary(i.customization)}` : ""}
                      </span>
                    ) : null}
                    {i.customization ? (
                      <PlateLogoAsset
                        customization={i.customization}
                        orderNumber={order.number}
                        fileUrl={logoFiles.get(i.id)?.view}
                        downloadUrl={logoFiles.get(i.id)?.download}
                      />
                    ) : null}
                    <span className="text-muted-foreground">
                      {formatMNT(i.unitPrice)} × {i.quantity}
                    </span>
                  </div>
                  <span className="font-semibold">{formatMNT(i.lineTotal)}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded border px-4 py-2">
            <h2 className="py-2 font-semibold">Хэрэглэгч ба хаяг</h2>
            <div className="divide-y">
              <CopyRow label="Нэр" value={`${order.customerName}${order.email ? ` · ${order.email}` : ""}`} copyText={order.customerName} />
              <CopyRow label="Утас" value={order.phone} copyText={order.phone} />
              {pickup ? (
                <div className="py-2 text-[15px]">Үйлдвэрээс очиж авна</div>
              ) : (
                <CopyRow
                  label={a.remote ? "Орон нутаг" : "Хаяг"}
                  value={`${addressText}${order.note ? `\n${noteLabel}: ${order.note}` : ""}`}
                  copyText={[addressText, order.note].filter(Boolean).join("\n")}
                  multiline
                />
              )}
              {pickup && order.note ? <CopyRow label="Тэмдэглэл" value={order.note} copyText={order.note} /> : null}
            </div>
            {order.userId ? (
              <Link href={`/admin/customers/${order.userId}`} className="block py-2 text-sm underline">
                Бүртгэлтэй хэрэглэгчийн профайл →
              </Link>
            ) : null}
          </section>

          <section className="rounded border p-4">
            <h2 className="mb-3 font-semibold">Төлвийн түүх</h2>
            <ol className="flex flex-col gap-3">
              {order.events.map((e, n) => (
                <li key={n} className="flex gap-3 text-sm">
                  <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", n === order.events.length - 1 ? "bg-foreground" : "bg-border-strong")} aria-hidden />
                  <span className="flex flex-col">
                    <span className="font-medium">{ORDER_STATUS_LABEL[e.status]}</span>
                    {e.note ? <span className="text-muted-foreground">{e.note}</span> : null}
                    <span className="text-xs text-muted-foreground">{formatDateTime(e.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="flex flex-col gap-5">
          <section className="flex flex-col gap-3 rounded border p-4">
            <h2 className="font-semibold">Үйлдэл</h2>
            <OrderStatusControl orderId={order.id} status={order.status} superAdmin={profile.role === "super_admin"} />
            <Button variant="outline" block asChild>
              <Link href={`/admin/orders/${order.id}/invoice`} target="_blank">
                Нэхэмжлэх хэвлэх
              </Link>
            </Button>
          </section>

          <section className="rounded border p-4">
            <h2 className="mb-2 font-semibold">Дүн</h2>
            <dl className="flex flex-col gap-1.5 text-sm">
              <Row label="Барааны дүн" value={formatMNT(order.subtotal)} />
              {order.pointsUsed ? <Row label="Оноо" value={`−${formatMNT(order.pointsUsed)}`} /> : null}
              <Row label="Хүргэлт" value={pickup ? "Очиж авна" : order.deliveryFee ? formatMNT(order.deliveryFee) : "Үнэгүй"} />
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <dt>Нийт төлөх дүн</dt>
                <dd>{formatMNT(order.total)}</dd>
              </div>
            </dl>
            {payments?.length ? (
              <ul className="mt-3 flex flex-col gap-1 border-t pt-3 text-xs text-muted-foreground">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>
                      {p.provider.toUpperCase()} · {p.status}
                    </span>
                    <span>
                      {formatMNT(p.amount)}
                      {p.paid_at ? ` · ${formatDateTime(p.paid_at)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </aside>
      </div>

      <AdminNoteButton orderId={order.id} initial={note ? { note: note.note, updatedAt: note.updated_at } : null} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
