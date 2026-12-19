import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { OrderList } from "@/features/orders/order-list";
import { getMyOrders } from "@/features/orders/queries";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import { requireProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/domain";

export const metadata: Metadata = { title: "Миний захиалгууд", robots: { index: false } };

const TABS: (OrderStatus | "all")[] = ["all", "pending_payment", "paid", "processing", "shipped", "delivered", "cancelled"];

export default async function OrdersPage({ searchParams }: PageProps<"/account/orders">) {
  await requireProfile("/account/orders");
  const { status } = await searchParams;
  const current = (TABS.includes(status as OrderStatus) ? status : "all") as OrderStatus | "all";
  const orders = await getMyOrders(current === "all" ? undefined : current);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[34px] font-bold">Миний захиалгууд</h1>
      <nav aria-label="Төлөвөөр шүүх" className="-mx-1 flex gap-2 overflow-x-auto px-1">
        {TABS.map((s) => (
          <Link
            key={s}
            href={s === "all" ? "/account/orders" : `/account/orders?status=${s}`}
            aria-current={current === s ? "page" : undefined}
            className={cn("flex min-h-10 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium", current === s ? "border-foreground bg-foreground text-background" : "border-border-strong")}
          >
            {s === "all" ? "Бүгд" : ORDER_STATUS_LABEL[s]}
          </Link>
        ))}
      </nav>
      {orders.length ? <OrderList orders={orders} /> : <EmptyState title="Захиалга олдсонгүй" action={<Button asChild variant="outline"><Link href="/products">Дэлгүүр хэсэх</Link></Button>} />}
    </div>
  );
}
