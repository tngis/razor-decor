import { CartDrawer } from "@/components/layout/cart-drawer";
import { ScrollReset } from "@/components/layout/scroll-reset";
import { SiteHeader } from "@/components/layout/site-header";
import { getCategories } from "@/features/catalog/queries";

/**
 * The footer comes through the `@footer` slot because only the home page has
 * one: elsewhere it is not rendered at all, and here it stays a sibling of
 * <main>, keeping its landmark role.
 */
export default async function ShopLayout({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const categories = await getCategories();
  return (
    <>
      <ScrollReset />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-background focus:p-3">
        Үндсэн агуулга руу шилжих
      </a>
      <SiteHeader categories={categories} />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      {footer}
      <CartDrawer />
    </>
  );
}
