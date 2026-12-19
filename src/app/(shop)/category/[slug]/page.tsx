import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductListing } from "@/features/catalog/components/product-listing";
import { getAllProducts, getCategories } from "@/features/catalog/queries";

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = (await getCategories()).find((c) => c.slug === slug);
  return category ? { title: category.name, description: category.description ?? undefined } : {};
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const [{ slug }, sp, categories, products] = await Promise.all([params, searchParams, getCategories(), getAllProducts()]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  return (
    <ProductListing
      title={category.name}
      description={category.description}
      products={products.filter((p) => p.category?.slug === slug)}
      searchParams={sp}
      breadcrumbs={[{ href: "/", label: "Нүүр" }, { href: "/products", label: "Бүтээгдэхүүн" }, { label: category.name }]}
    />
  );
}
