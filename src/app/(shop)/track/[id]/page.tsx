import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/misc";
import { canAccessOrder } from "@/features/orders/access";
import { OrderDetail } from "@/features/orders/order-detail";
import { getOrderView } from "@/features/orders/queries";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Захиалгын явц", robots: { index: false } };

export default async function TrackOrderPage({ params, searchParams }: PageProps<"/track/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const t = typeof sp.t === "string" ? sp.t : "";
  if (!isSupabaseConfigured || !(await canAccessOrder(id, t))) notFound();
  const order = await getOrderView(id);
  if (!order) notFound();
  return (
    <Container size="page" className="flex flex-col gap-6 py-8 md:py-10">
      <h1 className="text-[34px] font-bold">Захиалга {order.number}</h1>
      <OrderDetail
        order={order}
        actions={
          order.status === "pending_payment" ? (
            <Button asChild>
              <Link href={`/order/${order.id}/pay?t=${t}`}>Төлөх</Link>
            </Button>
          ) : null
        }
      />
    </Container>
  );
}
