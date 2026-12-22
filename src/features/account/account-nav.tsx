"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearCheckoutDraft } from "@/features/checkout/draft";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type NavLink = { href: string; label: string; show?: boolean };

export function AccountNav({ profile = true, notifications = false, points = true }: { profile?: boolean; notifications?: boolean; points?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const LINKS = (
    [
      { href: "/account", label: "Тойм" },
      { href: "/account/orders", label: "Захиалгууд" },
      { href: "/account/profile", label: "Миний мэдээлэл", show: profile },
      { href: "/account/addresses", label: "Хаягууд" },
      { href: "/account/points", label: "Оноо", show: points },
      { href: "/account/notifications", label: "Мэдэгдэл", show: notifications },
    ] satisfies NavLink[]
  ).filter((l: NavLink) => l.show !== false);
  return (
    <nav aria-label="Миний булан" className="flex shrink-0 gap-1 overflow-x-auto md:w-52 md:flex-col">
      {LINKS.map((l) => {
        const active = l.href === "/account" ? pathname === l.href : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex min-h-11 items-center whitespace-nowrap rounded px-3 text-[15px] font-medium", active ? "bg-foreground text-background" : "hover:bg-muted")}
          >
            {l.label}
          </Link>
        );
      })}
      <button
        type="button"
        className="flex min-h-11 items-center whitespace-nowrap rounded px-3 text-left text-[15px] text-muted-foreground hover:bg-muted"
        onClick={async () => {
          await createClient().auth.signOut();
          clearCheckoutDraft();
          router.replace("/");
          router.refresh();
        }}
      >
        Гарах
      </button>
    </nav>
  );
}
