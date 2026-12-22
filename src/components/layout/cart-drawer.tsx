"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { CartLines, CartSelectAll } from "@/features/cart/cart-lines";
import { CheckoutButton } from "@/features/cart/cart-view";
import { cartTotals, useCart, useSelectedItems } from "@/features/cart/store";
import { useHydrated } from "@/features/cart/use-hydrated";
import { formatMNT } from "@/lib/format";

export function CartDrawer() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const drawerOpen = useCart((s) => s.drawerOpen);
  const setDrawerOpen = useCart((s) => s.setDrawerOpen);
  const selected = useSelectedItems();
  const { subtotal } = cartTotals(selected);

  // Another tab changed the cart: take it over. Without this the older tab's
  // next change would write its stale copy back and drop those lines.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === useCart.persist.getOptions().name) void useCart.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const close = () => setDrawerOpen(false);

  return (
    <Sheet open={hydrated && drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent title={`Таны сагс (${items.length})`} side="right">
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-4 p-10 text-center">
            <p className="text-muted-foreground">Сагс хоосон байна.</p>
            <Button variant="outline" onClick={close} asChild>
              <Link href="/products">Бараа үзэх</Link>
            </Button>
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex-1 px-5">
              <div className="border-b">
                <CartSelectAll />
              </div>
              <CartLines compact />
            </div>
            <div className="sticky bottom-0 flex flex-col gap-3 border-t bg-background p-5">
              <div className="flex justify-between text-base font-semibold">
                <span>Барааны дүн</span>
                <span>{formatMNT(subtotal)}</span>
              </div>
              <p className="text-[13px] text-muted-foreground">
                Хүргэлтийн төлбөр хаягийн байршлаас хамааран ялгаатай. Эцсийн дүнг захиалгын хуудаснаас харна уу.
              </p>
              <CheckoutButton disabled={!selected.length} onNavigate={close} />
              <Button variant="ghost" block asChild onClick={close}>
                <Link href="/cart">Сагс харах</Link>
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
