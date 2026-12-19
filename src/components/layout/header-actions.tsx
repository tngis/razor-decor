"use client";

import { ShoppingBag, User } from "lucide-react";
import Link from "next/link";
import { cartTotals, useCart } from "@/features/cart/store";
import { useHydrated } from "@/features/cart/use-hydrated";
import { useSession } from "@/features/auth/use-session";

export function HeaderActions() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const setDrawerOpen = useCart((s) => s.setDrawerOpen);
  const { user } = useSession();
  const count = hydrated ? cartTotals(items).count : 0;

  return (
    <div className="ml-auto flex items-center gap-1 md:ml-0">
      <Link
        href={user ? "/account" : "/login"}
        aria-label={user ? "Миний булан" : "Нэвтрэх"}
        className="flex size-11 items-center justify-center rounded hover:bg-muted"
      >
        <User className="size-[22px]" strokeWidth={1.8} />
      </Link>
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label={`Сагс, ${count} бараа`}
        className="relative flex size-11 items-center justify-center rounded hover:bg-muted"
      >
        <ShoppingBag className="size-[22px]" strokeWidth={1.8} />
        {count > 0 ? (
          <span className="absolute right-1 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground px-1 text-[11px] font-semibold text-background">
            {count}
          </span>
        ) : null}
      </button>
    </div>
  );
}
