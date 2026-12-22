import { notFound, redirect } from "next/navigation";
import { categoryHref } from "@/features/catalog/filter";
import { getCategories } from "@/features/catalog/queries";

/** Categories are tags on the products page now; old links and saved banners still lead there. */
export default async function CategoryPage({ params }: PageProps<"/category/[slug]">) {
  const [{ slug }, categories] = await Promise.all([params, getCategories()]);
  if (!categories.some((c) => c.slug === slug)) notFound();
  redirect(categoryHref(slug));
}
