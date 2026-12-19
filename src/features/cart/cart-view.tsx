"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { formatMNT } from "@/lib/format";
import { CartLines } from "./cart-lines";
import { cartTotals, useCart } from "./store";
import { useHydrated } from "./use-hydrated";

export function CartView() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const { subtotal, pointsToEarn } = cartTotals(items);

  if (!hydrated) return <Skeleton className="h-64" />;
  if (!items.length) {
    return (
      <EmptyState
        title="Сагс хоосон байна"
        description="Таалагдсан бүтээгдэхүүнээ сагсандаа нэмээрэй."
        action={
          <Button asChild>
            <Link href="/products">Бүтээгдэхүүн үзэх</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <CartLines />
      <aside className="flex h-fit flex-col gap-4 rounded bg-muted p-6 lg:sticky lg:top-24">
        <h2 className="text-xl font-semibold">Захиалгын дүн</h2>
        <dl className="flex flex-col gap-2 text-[15px]">
          <div className="flex justify-between">
            <dt>Дэд дүн</dt>
            <dd className="font-semibold">{formatMNT(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Хүргэлт</dt>
            <dd>Checkout дээр бодогдоно</dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Цуглуулах оноо</dt>
            <dd>+{pointsToEarn}</dd>
          </div>
        </dl>
        <Button size="lg" block asChild>
          <Link href="/checkout">Захиалах</Link>
        </Button>
        <p className="text-center text-[13px] text-muted-foreground">Төлбөр: QPay</p>
      </aside>
    </div>
  );
}
