import "server-only";
import { categoryHref } from "@/features/catalog/filter";
import { getCategories } from "@/features/catalog/queries";
import { getFlags } from "@/lib/flags";

export type LinkOption = { label: string; href: string };

/** Where a banner's button can lead, by name. Pages that are switched off are left out: they would open a 404. */
export async function getHeroLinks(): Promise<LinkOption[]> {
  const [categories, flags] = await Promise.all([getCategories(), getFlags()]);
  return [
    { label: "Бүх бараа", href: "/products" },
    ...(flags.sale_events ? [{ label: "Хямдрал", href: "/sale" }] : []),
    ...(flags.cnc_orders ? [{ label: "CNC зүсвэр", href: "/cnc" }] : []),
    { label: "Захиалгаар хийлгэх", href: "/custom-order" },
    { label: "Бидний тухай", href: "/about" },
    ...categories.map((c) => ({ label: `Ангилал: ${c.name}`, href: categoryHref(c.slug) })),
  ];
}
