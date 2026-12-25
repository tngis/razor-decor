import { notFound } from "next/navigation";
import { PrintButton } from "@/features/admin/orders/order-detail-widgets";
import { BackLink } from "@/features/admin/ui/back-link";
import { formatAddress } from "@/features/checkout/address";
import { getOrderView } from "@/features/orders/queries";
import { requireRole } from "@/lib/auth";
import { formatDeliveryDay } from "@/lib/delivery";
import { formatDateTime, formatMNT } from "@/lib/format";
import { getStoreInfo } from "@/lib/settings";

export const metadata = { title: "Нэхэмжлэх" };

export default async function InvoicePage({ params }: PageProps<"/admin/orders/[id]/invoice">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireRole(["operator", "super_admin"]);
  const [order, store] = await Promise.all([getOrderView(id), getStoreInfo()]);
  if (!order) notFound();
  const pickup = order.deliveryMethod === "pickup" || !!order.shippingAddress.pickup;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <BackLink href={`/admin/orders/${id}`}>{order.number}</BackLink>
        <PrintButton />
      </div>

      <div className="print-sheet space-y-6 rounded-lg p-6 text-sm sm:p-8 print:rounded-none print:p-0">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-xl font-bold tracking-[0.06em]">RAZOR DECOR</p>
            <h1 className="text-muted-foreground">Нэхэмжлэх / Invoice</h1>
          </div>
          <div className="text-right">
            <p className="font-mono font-semibold">{order.number}</p>
            <p className="text-muted-foreground">{formatDateTime(order.createdAt)}</p>
          </div>
        </div>

        <div className="grid gap-4 border-y py-3 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <p className="font-medium">{order.customerName}</p>
            <p className="text-muted-foreground">{order.phone}</p>
            <p className="text-muted-foreground">{pickup ? "Үйлдвэрээс очиж авна" : formatAddress(order.shippingAddress)}</p>
            {order.deliverOn ? <p className="text-muted-foreground">Хүргэх өдөр: {formatDeliveryDay(order.deliverOn)}</p> : null}
          </div>
          <div className="text-muted-foreground sm:text-right print:text-right">
            <p className="font-medium text-foreground">{store.name}</p>
            {store.phone ? <p>{store.phone}</p> : null}
            {store.address ? <p>{store.address}</p> : null}
          </div>
        </div>

        <table className="w-full">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2 font-medium">Бараа</th>
              <th className="py-2 text-center font-medium">Тоо</th>
              <th className="py-2 pl-3 text-right font-medium">Үнэ</th>
              <th className="py-2 pl-3 text-right font-medium">Дүн</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {order.items.map((i) => (
              <tr key={i.id} className="break-inside-avoid border-b align-top">
                <td className="py-2 pr-3">
                  {i.productName}
                  {i.variantLabel ? <span className="block text-xs text-muted-foreground">{i.variantLabel}</span> : null}
                  {i.customization ? <span className="block text-xs text-muted-foreground">«{i.customization.mainText}»</span> : null}
                </td>
                <td className="py-2 text-center">{i.quantity}</td>
                <td className="py-2 pl-3 text-right">{formatMNT(i.unitPrice)}</td>
                <td className="py-2 pl-3 text-right">{formatMNT(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto w-60 space-y-1 tabular-nums">
          <Row label="Барааны дүн" value={formatMNT(order.subtotal)} />
          {order.pointsUsed ? <Row label="Оноо" value={`−${formatMNT(order.pointsUsed)}`} /> : null}
          <Row label="Хүргэлт" value={pickup ? "Очиж авна" : order.deliveryFee ? formatMNT(order.deliveryFee) : "Үнэгүй"} />
          <div className="flex justify-between border-t pt-1 font-semibold">
            <span>Нийт төлөх дүн</span>
            <span>{formatMNT(order.total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
