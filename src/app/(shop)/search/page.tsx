import type { Metadata } from "next";
import Link from "next/link";
import { Container, EmptyState } from "@/components/ui/misc";
import { ProductGrid } from "@/features/catalog/components/product-card";
import { getAllProducts, getCategories, getFeaturedProducts } from "@/features/catalog/queries";
import { searchProducts } from "@/features/catalog/search";

export const metadata: Metadata = { title: "Хайлт", robots: { index: false } };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";
  const [all, categories] = await Promise.all([getAllProducts(), getCategories()]);
  const results = searchProducts(all, query);

  return (
    <Container className="flex flex-col gap-6 py-8 md:py-10">
      <h1 className="text-[34px] font-bold md:text-[44px]">{query ? `“${query}”` : "Хайлт"}</h1>
      {query ? <p className="text-sm text-muted-foreground">{results.length} илэрц</p> : null}
      {results.length ? (
        <ProductGrid products={results} />
      ) : (
        <>
          <EmptyState
            title={query ? "Илэрц олдсонгүй" : "Хайх үгээ оруулна уу"}
            description="Өөр үгээр хайх эсвэл доорх ангиллуудаас сонгоно уу."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {categories.map((c) => (
                  <Link key={c.slug} href={`/category/${c.slug}`} className="rounded border border-border-strong px-4 py-2.5 text-sm font-medium hover:border-foreground">
                    {c.name}
                  </Link>
                ))}
              </div>
            }
          />
          <h2 className="mt-6 text-2xl font-semibold">Онцлох бүтээгдэхүүн</h2>
          <ProductGrid products={await getFeaturedProducts(4)} />
        </>
      )}
    </Container>
  );
}
