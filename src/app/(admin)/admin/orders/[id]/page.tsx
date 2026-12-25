import { ImageIcon, MapPin, NotebookText, Phone, Printer, Store } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNoteButton } from "@/features/admin/orders/order-detail-widgets";
import { OrderStatusControl } from "@/features/admin/orders/order-status-control";
import { PlateLogoAsset } from "@/features/admin/orders/plate-logo-asset";
import { ORDER_TONE } from "@/features/admin/orders/status-tone";
import { BackLink } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { Card, Separator } from "@/features/admin/ui/card";
import { CopyValue } from "@/features/admin/ui/copy-value";
import { ContactRow, ContactRows, DetailColumns, DetailHeader, Fact, StatusHistory, SumRow } from "@/features/admin/ui/detail";
import { formatAddress } from "@/features/checkout/address";
import { getDeliveryConfig } from "@/features/checkout/queries";
import { getOrderView } from "@/features/orders/queries";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { logoSummary } from "@/features/plate/logo-presets";
import { requireRole } from "@/lib/auth";
import { formatDeliveryDay } from "@/lib/delivery";
import { formatDate, formatDateTime, formatMNT } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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
  const pieces = order.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="space-y-6 pb-20">
      <BackLink href="/admin/orders">Захиалгууд</BackLink>

      <DetailHeader
        title={order.number}
        tone={ORDER_TONE[order.status]}
        status={ORDER_STATUS_LABEL[order.status]}
        badges={[(paid || order.status !== "cancelled") && (paid ? "Төлсөн" : "Төлөөгүй"), !order.userId && "Зочин"]}
      >
        <Fact label="Захиалсан">
          <span className="tabular-nums">{formatDate(order.createdAt, "yyyy.MM.dd · HH:mm")}</span>
        </Fact>
        <Fact label={pickup ? "Хүлээн авах" : "Хүргэх өдөр"}>
          <span className="font-semibold">{pickup ? "Үйлдвэрээс очиж авна" : order.deliverOn ? formatDeliveryDay(order.deliverOn) : "—"}</span>
        </Fact>
        {zone ? <Fact label="Бүс">{zone.name}</Fact> : null}
      </DetailHeader>

      {refundDue ? (
        <div role="status" className="space-y-0.5 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
          <p className="font-medium">Мөнгө буцаах шаардлагатай: {formatMNT(order.total)}</p>
          <p>Төлөгдсөн захиалга цуцлагдсан. {order.phone} дугаараар холбогдож дансаа авна уу.</p>
        </div>
      ) : null}

      <DetailColumns
        main={
          <>
            <Card className="overflow-hidden max-lg:order-1">
              <h2 className="sr-only">Бараа</h2>
              <ol className="text-sm [&>li:nth-child(even)]:bg-secondary/60">
                {order.items.map((i, n) => (
                  <li key={i.id} className="flex gap-3 p-4">
                    <span className="shrink-0 tabular-nums text-muted-foreground">{n + 1}.</span>
                    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary text-muted-foreground">
                      {i.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.imageUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <ImageIcon className="size-4" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-medium">{i.productName}</p>
                      {i.variantLabel ? <p className="text-muted-foreground">{i.variantLabel}</p> : null}
                      {i.customization ? (
                        <p className="text-muted-foreground">
                          Бичвэр: «{i.customization.mainText}»{i.customization.subText ? ` · ${i.customization.subText}` : ""}
                          {logoSummary(i.customization) ? ` · ${logoSummary(i.customization)}` : ""}
                        </p>
                      ) : null}
                      <p className="tabular-nums text-muted-foreground">
                        {formatMNT(i.unitPrice)} × {i.quantity}
                      </p>
                      {i.customization ? (
                        <PlateLogoAsset
                          customization={i.customization}
                          orderNumber={order.number}
                          fileUrl={logoFiles.get(i.id)?.view}
                          downloadUrl={logoFiles.get(i.id)?.download}
                        />
                      ) : null}
                    </div>
                    <span className="shrink-0 font-medium tabular-nums">{formatMNT(i.lineTotal)}</span>
                  </li>
                ))}
              </ol>
            </Card>

            <Card className="p-5 text-sm max-lg:order-2">
              <h2 className="font-medium">Харилцагч ба хаяг</h2>
              <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                <span className="min-w-0 wrap-break-word">
                  {order.customerName}
                  {order.email ? ` · ${order.email}` : ""}
                </span>
                <CopyValue value={order.customerName} label="Нэр" />
              </p>
              <ContactRows>
                <ContactRow icon={Phone} label="Утас" copy={order.phone}>
                  <a href={`tel:${order.phone}`} className="tabular-nums underline-offset-4 hover:underline">
                    {order.phone}
                  </a>
                </ContactRow>
                {pickup ? (
                  <ContactRow icon={Store} label="Хүлээн авах">
                    Үйлдвэрээс очиж авна
                  </ContactRow>
                ) : (
                  <ContactRow icon={MapPin} label={a.remote ? "Орон нутаг" : "Хаяг"} copy={[addressText, order.note].filter(Boolean).join("\n")}>
                    {addressText}
                    {order.note ? (
                      <span className="mt-0.5 block whitespace-pre-line text-muted-foreground">
                        {a.remote ? "Унаа явах газар: " : ""}
                        {order.note}
                      </span>
                    ) : null}
                  </ContactRow>
                )}
                {pickup && order.note ? (
                  <ContactRow icon={NotebookText} label="Тэмдэглэл" copy={order.note}>
                    <span className="whitespace-pre-line">{order.note}</span>
                  </ContactRow>
                ) : null}
              </ContactRows>
              {order.userId ? (
                <Link href={`/admin/customers/${order.userId}`} className="mt-4 inline-block underline-offset-4 hover:underline">
                  Бүртгэлтэй харилцагчийн хуудас →
                </Link>
              ) : null}
            </Card>

            <StatusHistory events={order.events.map((e) => ({ label: ORDER_STATUS_LABEL[e.status], note: e.note, at: e.createdAt }))} className="max-lg:order-5" />
          </>
        }
        aside={
          <>
            <Card className="space-y-3 p-5 text-sm max-lg:order-4">
              <h2 className="font-medium">Дүн</h2>
              <SumRow label={`Барааны дүн (${pieces} ш)`} value={formatMNT(order.subtotal)} />
              {order.pointsUsed ? <SumRow label="Оноо" value={`−${formatMNT(order.pointsUsed)}`} credit /> : null}
              <SumRow label="Хүргэлт" value={pickup ? "Очиж авна" : order.deliveryFee ? `+${formatMNT(order.deliveryFee)}` : "Үнэгүй"} />
              <Separator />
              <div className="flex justify-between gap-3 font-semibold">
                <span>Нийт төлөх дүн</span>
                <span className="tabular-nums">{formatMNT(order.total)}</span>
              </div>
              {payments?.length ? (
                <div className="space-y-1.5 pt-1 text-xs">
                  <p className="text-muted-foreground">Гүйлгээ</p>
                  {payments.map((p) => (
                    <div key={p.id}>
                      <p className="break-all font-mono">
                        {p.provider.toUpperCase()}
                        {p.invoice_id ? ` · ${p.invoice_id}` : ""}
                      </p>
                      <p className="text-muted-foreground">
                        {formatMNT(p.amount)} · {PAYMENT_LABEL[p.status] ?? p.status}
                        {p.paid_at ? ` · ${formatDateTime(p.paid_at)}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>

            <Card className="space-y-3 p-5 max-lg:order-3">
              <h2 className="font-medium">Үйлдэл</h2>
              <OrderStatusControl
                orderId={order.id}
                orderNumber={order.number}
                status={order.status}
                paid={paid}
                preparedAt={order.preparedAt}
                superAdmin={profile.role === "super_admin"}
              />
              <Button variant="ghost" block className="h-11 md:h-10" asChild>
                <Link href={`/admin/orders/${order.id}/invoice`}>
                  <Printer aria-hidden />
                  Нэхэмжлэх хэвлэх
                </Link>
              </Button>
            </Card>
          </>
        }
      />

      <AdminNoteButton orderId={order.id} note={note?.note ?? ""} updatedAt={note?.updated_at ?? null} />
    </div>
  );
}

const PAYMENT_LABEL: Record<string, string> = {
  pending: "хүлээгдэж буй",
  paid: "төлсөн",
  failed: "амжилтгүй",
  cancelled: "цуцлагдсан",
  expired: "хугацаа дууссан",
};
