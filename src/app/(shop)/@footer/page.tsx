import { SiteFooter } from "@/components/layout/site-footer";
import { getCategories } from "@/features/catalog/queries";
import { getStoreInfo } from "@/lib/settings";

/** Matches `/` only: the footer belongs to the home page alone (Vonscent). */
export default async function FooterSlot() {
  const [categories, store] = await Promise.all([getCategories(), getStoreInfo()]);
  return <SiteFooter categories={categories} store={store} />;
}
