import { notFound } from "next/navigation";
import { getCategories } from "@/features/catalog/queries";

/** Checked here, above loading.tsx: once the skeleton streams, the status can no longer be 404. */
export default async function CategoryLayout({ children, params }: LayoutProps<"/category/[slug]">) {
  const [{ slug }, categories] = await Promise.all([params, getCategories()]);
  if (!categories.some((c) => c.slug === slug)) notFound();
  return children;
}
