"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/products", label: "Бүтээгдэхүүн" },
  { href: "/cnc", label: "CNC зүсвэр" },
];

/** Main links; the current one is underlined. Categories are tags on the products page. */
export function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Үндсэн цэс" className="hidden items-center gap-6 text-[15px] font-medium lg:flex">
      {LINKS.map((l) => {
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
