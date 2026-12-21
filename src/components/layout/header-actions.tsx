"use client";

import { ShoppingBag } from "lucide-react";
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
  // Lines, not units (Vonscent): the drawer title shows the same number.
  const count = hydrated ? items.length : 0;

  return (
    <div className="ml-auto flex items-center gap-1 md:ml-0">
      {user ? <NotificationBell key={user.id} userId={user.id} /> : null}
      <ProfileMenu />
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
