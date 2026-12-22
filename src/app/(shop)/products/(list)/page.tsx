import type { Metadata } from "next";
import { Container } from "@/components/ui/misc";
import { Breadcrumbs } from "@/features/catalog/components/breadcrumbs";
import { Catalog } from "@/features/catalog/components/catalog";
import { ProductCard } from "@/features/catalog/components/product-card";
import { applyCatalogView, categoryHref, parseCatalogView } from "@/features/catalog/filter";
import { getAllProducts, getCategories } from "@/features/catalog/queries";

const TITLE = "Бүх бүтээгдэхүүн";

/** An unknown category in the address shows everything. */
async function readView(searchParams: PageProps<"/products">["searchParams"]) {
  const [params, categories] = await Promise.all([searchParams, getCategories()]);
  const view = parseCatalogView(params);
  const category = categories.find((c) => c.slug === view.category);
  return { categories, category, view: { ...view, category: category?.slug } };
}

export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const { category } = await readView(searchParams);
  return {
    title: category?.name ?? TITLE,
    description: category?.description ?? undefined,
    // Sorting does not make another page.
    alternates: { canonical: category ? categoryHref(category.slug) : "/products" },
  };
}

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const [products, { categories, view }] = await Promise.all([getAllProducts(), readView(searchParams)]);
  // The first screen of this address; the other photos load as they come near.
  const lead = new Set(applyCatalogView(products, view).slice(0, 5).map((p) => p.id));
  return (
    <Container className="flex flex-col gap-6 py-8 md:py-10">
      <Breadcrumbs items={[{ href: "/", label: "Нүүр" }, { label: "Бүтээгдэхүүн" }]} />
      <Catalog
        title={TITLE}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
        items={products.map((p) => ({
          id: p.id,
          category: p.category,
          createdAt: p.createdAt,
          minPrice: p.minPrice,
          soldCount: p.soldCount,
          card: <ProductCard product={p} eager={lead.has(p.id)} />,
        }))}
      />
    </Container>
  );
}
