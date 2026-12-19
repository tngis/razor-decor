"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/domain";
import { ADMIN_NAV } from "./nav";

export function AdminSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Админ цэс" className="flex flex-col gap-0.5 p-3">
      {ADMIN_NAV.filter((n) => !n.roles || n.roles.includes(role)).map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-10 items-center justify-between rounded px-3 text-sm",
              active ? "bg-foreground text-background" : "hover:bg-muted",
              !n.ready && !active && "text-muted-foreground",
            )}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
