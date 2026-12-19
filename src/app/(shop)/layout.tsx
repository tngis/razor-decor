import { CartDrawer } from "@/components/layout/cart-drawer";
import { SiteFooter } from "@/components/layout/site-footer";
import { getStoreInfo } from "@/lib/settings";
import { SiteHeader } from "@/components/layout/site-header";
import { getCategories } from "@/features/catalog/queries";

export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [categories, store] = await Promise.all([getCategories(), getStoreInfo()]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-background focus:p-3">
        Үндсэн агуулга руу шилжих
      </a>
      <SiteHeader categories={categories} />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter categories={categories} store={store} />
      <CartDrawer />
    </>
  );
}
