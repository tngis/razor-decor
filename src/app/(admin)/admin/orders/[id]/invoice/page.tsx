import { notFound } from "next/navigation";
import { PrintButton } from "@/features/admin/orders/order-detail-widgets";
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
    <div className="mx-auto flex max-w-3xl flex-col gap-6 bg-background p-6 text-[14px] print:p-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Нэхэмжлэх</h1>
          <p className="font-mono">{order.number}</p>
          <p className="text-muted-foreground">{formatDateTime(order.createdAt)}</p>
        </div>
        <div className="text-right">
          <p className="font-semibold">{store.name}</p>
          {store.phone ? <p>{store.phone}</p> : null}
          {store.address ? <p className="max-w-60">{store.address}</p> : null}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Хүлээн авагч</p>
          <p className="font-medium">{order.customerName}</p>
          <p>{order.phone}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{pickup ? "Хүлээн авах" : "Хүргэлт"}</p>
          <p>{pickup ? "Үйлдвэрээс очиж авна" : formatAddress(order.shippingAddress)}</p>
          {order.deliverOn ? <p>Хүргэх өдөр: {formatDeliveryDay(order.deliverOn)}</p> : null}
        </div>
      </div>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b-2 text-left">
            <th className="py-2">Бараа</th>
            <th className="py-2 text-right">Тоо</th>
            <th className="py-2 text-right">Үнэ</th>
            <th className="py-2 text-right">Дүн</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id} className="border-b">
              <td className="py-2">
                {i.productName}
                {i.variantLabel ? <span className="block text-xs text-muted-foreground">{i.variantLabel}</span> : null}
                {i.customization ? <span className="block text-xs text-muted-foreground">“{i.customization.mainText}”</span> : null}
              </td>
              <td className="py-2 text-right">{i.quantity}</td>
              <td className="py-2 text-right">{formatMNT(i.unitPrice)}</td>
              <td className="py-2 text-right">{formatMNT(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="pt-3 text-right">Барааны дүн</td>
            <td className="pt-3 text-right">{formatMNT(order.subtotal)}</td>
          </tr>
          {order.pointsUsed ? (
            <tr>
              <td colSpan={3} className="text-right">Оноо</td>
              <td className="text-right">−{formatMNT(order.pointsUsed)}</td>
            </tr>
          ) : null}
          <tr>
            <td colSpan={3} className="text-right">Хүргэлт</td>
            <td className="text-right">{formatMNT(order.deliveryFee)}</td>
          </tr>
          <tr className="text-base font-bold">
            <td colSpan={3} className="pt-2 text-right">Нийт төлөх дүн</td>
            <td className="pt-2 text-right">{formatMNT(order.total)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="flex justify-end">
        <PrintButton />
      </div>
    </div>
  );
}
