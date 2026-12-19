import { notFound } from "next/navigation";
import { OrderStatusActions } from "@/features/admin/order-status-actions";
import { OrderDetail } from "@/features/orders/order-detail";
import { getOrderView } from "@/features/orders/queries";

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  const order = await getOrderView(id);
  if (!order) notFound();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Захиалга {order.number}</h1>
      <OrderDetail order={order} actions={<OrderStatusActions orderId={order.id} status={order.status} />} />
    </div>
  );
}
