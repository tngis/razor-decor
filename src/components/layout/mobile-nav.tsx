"use client";

import { LogIn, Menu, PackageSearch, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useProfileSummary } from "@/features/account/use-profile-summary";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const { profile, loading } = useProfileSummary();
  const isStaff = profile?.isStaff ?? false;
  const pathname = usePathname();
  const close = () => setOpen(false);
  const current = (href: string) => (pathname === href ? "page" : undefined);
  const links = [
    { href: "/products", label: "Бүтээгдэхүүн" },
    { href: "/cnc", label: "CNC зүсвэр" },
  ];
  const secondary = [
    ...(isStaff ? [{ href: "/admin", label: "Админ самбар" }] : []),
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
          {/* A signed-in customer finds their orders in the account; a guest looks one up by number. */}
          <div className="flex flex-col gap-2.5">
            {profile ? (
              <Button asChild block>
                <Link href="/account" onClick={close}>
                  <User /> Миний булан
                </Link>
              </Button>
            ) : (
              <Button asChild block className={loading ? "invisible" : undefined}>
                <Link href="/login" onClick={close}>
                  <LogIn /> Нэвтрэх / Бүртгүүлэх
                </Link>
              </Button>
            )}
            <Button asChild block variant="outline">
              <Link href={profile ? "/account/orders" : "/track"} onClick={close}>
                <PackageSearch /> {profile ? "Миний захиалга" : "Захиалга шалгах"}
              </Link>
            </Button>
          </div>
          <nav aria-label="Үндсэн цэс" className="flex flex-col">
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
