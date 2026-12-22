import type { Metadata } from "next";
import { ProductListing } from "@/features/catalog/components/product-listing";
import { getAllProducts } from "@/features/catalog/queries";

export const metadata: Metadata = { title: "Бүх бүтээгдэхүүн" };

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const [products, params] = await Promise.all([getAllProducts(), searchParams]);
  return (
    <ProductListing
      title="Бүх бүтээгдэхүүн"
      products={products}
      searchParams={params}
      breadcrumbs={[{ href: "/", label: "Нүүр" }, { label: "Бүтээгдэхүүн" }]}
    />
  );
}
