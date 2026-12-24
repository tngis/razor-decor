"use client";

import { ShoppingBag } from "lucide-react";
import { usePathname } from "next/navigation";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { useCart } from "@/features/cart/store";
import { useHydrated } from "@/features/cart/use-hydrated";
import { useSession } from "@/features/auth/use-session";
import { ProfileMenu } from "@/features/account/components/profile-menu";
import { NotificationBell } from "@/features/notifications/components/bell";

export function HeaderActions() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const setDrawerOpen = useCart((s) => s.setDrawerOpen);
  const { user } = useSession();
  const pathname = usePathname();
  // On the cart it repeats the page; at checkout it leads away from paying.
  const hideCart = pathname === "/cart" || pathname === "/checkout";
  // Lines, not units (Vonscent): the drawer title shows the same number.
  const count = hydrated ? items.length : 0;

  return (
    <div className="flex items-center sm:gap-1">
      {user ? <NotificationBell key={user.id} userId={user.id} /> : null}
      {hideCart ? null : (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={`Сагс, ${count} бараа`}
          className="relative flex size-11 items-center justify-center rounded hover:bg-muted"
        >
          <ShoppingBag className="size-[22px]" strokeWidth={1.8} />
          {count > 0 ? (
            <span className="absolute right-1 top-1.5 isolate flex h-[18px] min-w-[18px] items-center justify-center rounded-full btn-silver px-1 text-[11px] font-bold">
              <LiquidMetal />
              {count}
            </span>
          ) : null}
        </button>
      )}
      <ProfileMenu />
    </div>
  );
}
