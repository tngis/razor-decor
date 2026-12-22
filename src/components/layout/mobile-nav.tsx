"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { Category } from "@/types/domain";
import { useProfileSummary } from "@/features/account/use-profile-summary";

export function MobileNav({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);
  const isStaff = useProfileSummary().profile?.isStaff ?? false;
  const pathname = usePathname();
  const close = () => setOpen(false);
  const current = (href: string) => (pathname === href ? "page" : undefined);
  const links = [
    ...categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name })),
    { href: "/cnc", label: "CNC зүсвэр" },
    { href: "/products", label: "Бүх бүтээгдэхүүн" },
  ];
  const secondary = [
    ...(isStaff ? [{ href: "/admin", label: "Админ самбар" }] : []),
    { href: "/track", label: "Захиалга шалгах" },
    { href: "/custom-order", label: "Захиалгат ба бөөний хүсэлт" },
    { href: "/help", label: "Тусламж" },
    { href: "/contact", label: "Холбоо барих" },
    { href: "/about", label: "Бидний тухай" },
  ];
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Цэс" className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded hover:bg-muted lg:hidden">
        <Menu className="size-6" />
      </SheetTrigger>
      <SheetContent side="left" title="Цэс">
        <div className="flex flex-col gap-6 p-5">
          <nav aria-label="Ангилал" className="flex flex-col">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={close} aria-current={current(l.href)} className="flex min-h-12 items-center border-b text-lg font-semibold aria-[current=page]:border-foreground">
                {l.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Тусламж" className="flex flex-col gap-1 text-[15px] text-subtle-foreground">
            {secondary.map((l) => (
              <Link key={l.href} href={l.href} onClick={close} aria-current={current(l.href)} className="flex min-h-11 items-center aria-[current=page]:font-semibold aria-[current=page]:text-foreground">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </SheetContent>
    </Sheet>
  );
}
