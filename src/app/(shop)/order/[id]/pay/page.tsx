import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Container } from "@/components/ui/misc";
import { canAccessOrder } from "@/features/orders/access";
import { getOrderView } from "@/features/orders/queries";
import { OrderPay } from "@/features/payment/order-pay";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Төлбөр", robots: { index: false } };

export default async function PayPage({ params, searchParams }: PageProps<"/order/[id]/pay">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const t = typeof sp.t === "string" ? sp.t : "";
  if (!isSupabaseConfigured || !(await canAccessOrder(id, t))) notFound();
  const order = await getOrderView(id);
  if (!order) notFound();
  if (order.status !== "pending_payment" && order.status !== "cancelled") redirect(`/order/${id}/success?t=${t}`);

  return (
    <Container className="flex max-w-xl flex-col gap-6 py-10">
      <div>
        <p className="text-sm text-muted-foreground">Захиалга {order.number}</p>
        <h1 className="text-[34px] font-bold">QPay-ээр төлөх</h1>
      </div>
      {order.status === "cancelled" ? (
        <p className="rounded bg-muted p-5">Энэ захиалгын төлбөрийн хугацаа дууссан тул цуцлагдсан. Сагс тань хадгалагдсан тул дахин захиална уу.</p>
      ) : (
        <OrderPay orderId={id} token={t} retryHref="/cart" />
      )}
    </Container>
  );
}
