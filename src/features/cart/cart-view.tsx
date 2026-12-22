"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { formatMNT } from "@/lib/format";
import { CartLines, CartSelectAll } from "./cart-lines";
import { cartTotals, useCart, useSelectedItems } from "./store";
import { useHydrated } from "./use-hydrated";

export function CartView() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const selected = useSelectedItems();
  const removeSelected = useCart((s) => s.removeSelected);
  const [confirming, setConfirming] = useState(false);
  const { subtotal, count } = cartTotals(selected);

  if (!hydrated) return <Skeleton className="h-64" />;
  if (!items.length) {
    return (
      <EmptyState
        title="Сагс хоосон байна"
        description="Таалагдсан бүтээгдэхүүнээ сагсандаа нэмээрэй."
        action={
          <Button asChild>
            <Link href="/products">Бараа үзэх</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-8 pb-24 lg:grid-cols-[1fr_380px] lg:pb-0">
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <CartSelectAll />
          {confirming ? (
            <span className="flex items-center gap-2 text-sm">
              Сонгосон барааг устгах уу?
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Болих
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  removeSelected();
                  setConfirming(false);
                }}
              >
                Устгах
              </Button>
            </span>
          ) : (
            <Button size="sm" variant="ghost" disabled={!selected.length} onClick={() => setConfirming(true)}>
              Сонгосныг устгах
            </Button>
          )}
        </div>
        <CartLines />
      </div>
      <aside className="flex h-fit flex-col gap-4 rounded bg-muted p-6 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:transition-[top] lg:duration-300">
        <h2 className="text-xl font-semibold">Захиалгын дүн</h2>
        <dl className="flex flex-col gap-2 text-[15px]">
          <div className="flex justify-between">
            <dt>Барааны дүн {count ? <span className="text-muted-foreground">({count} ш)</span> : null}</dt>
            <dd className="font-semibold">{formatMNT(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Хүргэлт</dt>
            <dd>Хаягаас хамаарна</dd>
          </div>
        </dl>
        <CheckoutButton disabled={!selected.length} label="Захиалга үргэлжлүүлэх" />
        <Button variant="ghost" block asChild>
          <Link href="/products">Үргэлжлүүлэн дэлгүүр хэсэх</Link>
        </Button>
      </aside>

      {/* Mobile: sticky pay pill */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex in-data-keyboard:hidden items-center gap-3 border-t bg-background p-3 lg:hidden">
        <div className="flex flex-1 flex-col">
          <span className="text-xs text-muted-foreground">Барааны дүн</span>
          <span className="font-bold">{formatMNT(subtotal)}</span>
        </div>
        <CheckoutButton disabled={!selected.length} label="Захиалах" />
      </div>
    </div>
  );
}

export function CheckoutButton({ disabled, label = "Захиалах", onNavigate }: { disabled: boolean; label?: string; onNavigate?: () => void }) {
  if (disabled) {
    return (
      <Button size="lg" block disabled>
        Захиалах бараагаа сонгоно уу
      </Button>
    );
  }
  return (
    <Button
      size="lg"
      block
      asChild
      onClick={() => {
        // The cart's own «Захиалах» orders the cart, not an earlier buy-now line.
        useCart.getState().clearBuyNow();
        onNavigate?.();
      }}
    >
      <Link href="/checkout">{label}</Link>
    </Button>
  );
}
