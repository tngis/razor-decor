import { Container } from "@/components/ui/misc";
import { AutoHideHeader } from "./auto-hide-header";
import type { Category } from "@/types/domain";
import { DesktopNav } from "./desktop-nav";
import { HeaderActions } from "./header-actions";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { GlobalSearch } from "@/features/search/components/global-search";

export { Logo };

export function SiteHeader({ categories }: { categories: Category[] }) {
  return (
    <AutoHideHeader className="border-b bg-background/95 backdrop-blur">
      <Container className="flex min-h-16 items-center gap-1.5 sm:gap-3 sm:min-h-[72px] lg:gap-8">
        <MobileNav categories={categories} />
        <Logo />
        <DesktopNav categories={categories} />
        <div className="-mr-2 ml-auto flex items-center sm:mr-0 sm:gap-1 md:gap-3 lg:gap-8">
          <div className="md:w-72">
            <GlobalSearch />
          </div>
          <HeaderActions />
        </div>
      </Container>
    </AutoHideHeader>
  );
}
