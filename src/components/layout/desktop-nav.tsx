"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/domain";

/** Category links; the current one is underlined. */
export function DesktopNav({ categories }: { categories: Category[] }) {
  const pathname = usePathname();
  const links = [...categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name })), { href: "/cnc", label: "CNC зүсвэр" }];
  return (
    <nav aria-label="Ангилал" className="hidden items-center gap-6 text-[15px] font-medium lg:flex">
      {links.map((l) => {
        const active = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 items-center after:absolute after:inset-x-0 after:bottom-1.5 after:h-0.5 after:transition-colors",
              active ? "after:bg-foreground" : "hover:text-muted-foreground",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
