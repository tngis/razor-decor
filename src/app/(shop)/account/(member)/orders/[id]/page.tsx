import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/features/catalog/components/product-listing";
import { canAccessOrder } from "@/features/orders/access";
import { CancelOrderButton } from "@/features/orders/cancel-order-button";
import { ReturnDialog, ReviewDialog } from "@/features/orders/order-actions";
import { OrderDetail } from "@/features/orders/order-detail";
import { getOrderView } from "@/features/orders/queries";
import { requireProfile } from "@/lib/auth";
import { signAccess } from "@/lib/otp";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Захиалгын дэлгэрэнгүй", robots: { index: false } };

export default async function AccountOrderPage({ params }: PageProps<"/account/orders/[id]">) {
  const { id } = await params;
  await requireProfile(`/account/orders/${id}`);
  if (!(await canAccessOrder(id, null))) notFound();
  const order = await getOrderView(id);
  if (!order) notFound();

  const supabase = await createClient();
  const [{ data: reviews }, { data: returns }] = await Promise.all([
    supabase.from("reviews").select("order_item_id").in("order_item_id", order.items.map((i) => i.id)),
    supabase.from("return_requests").select("status").eq("order_id", id),
  ]);
  const delivered = order.status === "delivered";

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ href: "/account/orders", label: "Захиалгууд" }, { label: order.number }]} />
      <h1 className="text-[34px] font-bold">Захиалга {order.number}</h1>
      <OrderDetail
        order={order}
        actions={
          <>
            {order.status === "pending_payment" ? (
              <Button asChild>
                <Link href={`/order/${order.id}/pay?t=${signAccess("order", order.id)}`}>Төлбөр төлөх</Link>
              </Button>
            ) : null}
            {order.status === "pending_payment" ? <CancelOrderButton orderId={order.id} /> : null}
            {delivered ? <ReviewDialog items={order.items} reviewedIds={(reviews ?? []).map((r) => r.order_item_id)} /> : null}
            {delivered && !returns?.length ? <ReturnDialog orderId={order.id} items={order.items.filter((i) => !i.customization)} /> : null}
            {returns?.length ? <span className="self-center text-sm text-muted-foreground">Буцаалтын хүсэлт: {returns[0].status === "requested" ? "хянагдаж байна" : returns[0].status}</span> : null}
          </>
        }
      />
    </div>
  );
}
