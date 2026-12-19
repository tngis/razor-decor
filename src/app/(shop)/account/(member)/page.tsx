import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { OrderList } from "@/features/orders/order-list";
import { getMyOrders } from "@/features/orders/queries";
import { requireProfile } from "@/lib/auth";
import { formatMNT } from "@/lib/format";

export const metadata: Metadata = { title: "Миний булан", robots: { index: false } };

export default async function AccountPage() {
  const profile = await requireProfile("/account");
  const orders = await getMyOrders(undefined, 3);
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[34px] font-bold">Сайн байна уу, {profile.fullName ?? "хэрэглэгч"}</h1>
        <p className="text-muted-foreground">{profile.phone}</p>
      </div>
      <Link href="/account/points" className="flex flex-col gap-1 rounded bg-inverse p-6 text-inverse-foreground">
        <span className="text-sm text-inverse-muted">Урамшууллын оноо</span>
        <span className="font-display text-4xl font-bold">{profile.pointsBalance.toLocaleString("mn-MN")}</span>
        <span className="text-sm text-inverse-muted">= {formatMNT(profile.pointsBalance)} хөнгөлөлт</span>
      </Link>
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold">Сүүлийн захиалгууд</h2>
          <Link href="/account/orders" className="text-sm font-semibold underline underline-offset-4">Бүгд</Link>
        </div>
        {orders.length ? (
          <OrderList orders={orders} />
        ) : (
          <EmptyState title="Захиалга алга" action={<Button asChild><Link href="/products">Бүтээгдэхүүн үзэх</Link></Button>} />
        )}
      </section>
    </div>
  );
}
