"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { CartLines } from "@/features/cart/cart-lines";
import { cartTotals, useCart } from "@/features/cart/store";
import { useHydrated } from "@/features/cart/use-hydrated";
import { formatMNT } from "@/lib/format";

export function CartDrawer() {
  const hydrated = useHydrated();
  const { items, drawerOpen, setDrawerOpen } = useCart();
  const { subtotal } = cartTotals(items);
  const close = () => setDrawerOpen(false);

  return (
    <Sheet open={hydrated && drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent title="Сагс" side="right">
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-4 p-10 text-center">
            <p className="text-muted-foreground">Сагс хоосон байна.</p>
            <Button variant="outline" onClick={close} asChild>
              <Link href="/products">Бүтээгдэхүүн үзэх</Link>
            </Button>
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex-1 px-5">
              <CartLines compact />
            </div>
            <div className="sticky bottom-0 flex flex-col gap-3 border-t bg-background p-5">
              <div className="flex justify-between text-base font-semibold">
                <span>Дэд дүн</span>
                <span>{formatMNT(subtotal)}</span>
              </div>
              <Button size="lg" block asChild onClick={close}>
                <Link href="/checkout">Захиалах</Link>
              </Button>
              <Button size="lg" variant="outline" block onClick={close}>
                Худалдаа үргэлжлүүлэх
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
