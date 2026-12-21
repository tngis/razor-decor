import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { OrderList } from "@/features/orders/order-list";
import { getMyOrders, type MyOrdersTab } from "@/features/orders/queries";
import { requireProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Миний захиалгууд", robots: { index: false } };

const TABS: { key: MyOrdersTab; label: string }[] = [
  { key: "all", label: "Бүгд" },
  { key: "active", label: "Идэвхтэй" },
  { key: "delivered", label: "Хүргэгдсэн" },
  { key: "cancelled", label: "Цуцлагдсан" },
];

export default async function OrdersPage({ searchParams }: PageProps<"/account/orders">) {
  await requireProfile("/account/orders");
  const { tab } = await searchParams;
  const current = TABS.find((t) => t.key === tab)?.key ?? "all";
  const orders = await getMyOrders(current);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[34px] font-bold">Миний захиалгууд</h1>
      <nav aria-label="Захиалга шүүх" className="-mx-1 flex gap-1 overflow-x-auto border-b px-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "all" ? "/account/orders" : `/account/orders?tab=${t.key}`}
            aria-current={current === t.key ? "page" : undefined}
            className={cn(
              "-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 px-4 text-sm font-medium",
              current === t.key ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {orders.length ? (
        <OrderList orders={orders} />
      ) : (
        <EmptyState
          title="Захиалга олдсонгүй"
          action={
            <Button asChild variant="outline">
              <Link href="/products">Дэлгүүр хэсэх</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
