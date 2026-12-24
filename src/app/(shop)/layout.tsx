import { CartDrawer } from "@/components/layout/cart-drawer";
import { ScrollReset } from "@/components/layout/scroll-reset";
import { SiteHeader } from "@/components/layout/site-header";
import { LiquidMetalProvider } from "@/components/liquid-metal/liquid-metal";

/**
 * The footer comes through the `@footer` slot because only the home page has
 * one: elsewhere it is not rendered at all, and here it stays a sibling of
 * <main>, keeping its landmark role.
 */
export default function ShopLayout({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <LiquidMetalProvider>
      <ScrollReset />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-background focus:p-3">
        Үндсэн агуулга руу шилжих
      </a>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      {footer}
      <CartDrawer />
    </LiquidMetalProvider>
  );
}
