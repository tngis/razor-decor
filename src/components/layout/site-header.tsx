import Link from "next/link";
import { Suspense } from "react";
import { Container } from "@/components/ui/misc";
import { AutoHideHeader } from "./auto-hide-header";
import type { Category } from "@/types/domain";
import { HeaderActions } from "./header-actions";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { SearchBox } from "./search-box";

export { Logo };

export function SiteHeader({ categories }: { categories: Category[] }) {
  return (
    <AutoHideHeader className="border-b bg-background/95 backdrop-blur">
      <Container className="flex min-h-16 items-center gap-3 sm:min-h-[72px] lg:gap-8">
        <MobileNav categories={categories} />
        <Logo />
        <nav aria-label="Ангилал" className="hidden items-center gap-6 text-[15px] font-medium lg:flex">
          {categories.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className="hover:text-muted-foreground">
              {c.name}
            </Link>
          ))}
          <Link href="/cnc" className="hover:text-muted-foreground">
            CNC зүсвэр
          </Link>
        </nav>
        <div className="ml-auto hidden w-72 md:block">
          <Suspense fallback={<div className="h-11 rounded bg-muted" />}>
            <SearchBox />
          </Suspense>
        </div>
        <HeaderActions />
      </Container>
    </AutoHideHeader>
  );
}
