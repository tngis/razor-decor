import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Container, EmptyState } from "@/components/ui/misc";
import type { Product } from "@/types/domain";
import { applyFilters, facetValues, parseFilters } from "../filter";
import { FilterSheet, FilterSidebar, SortSelect } from "./filters";
import { ProductGrid } from "./product-card";

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden>/</span> : null}
            {it.href ? (
              <Link href={it.href} className="hover:text-foreground">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ProductListing({
  title,
  description,
  products,
  searchParams,
  breadcrumbs,
}: {
  title: string;
  description?: string | null;
  products: Product[];
  searchParams: Record<string, string | string[] | undefined>;
  breadcrumbs: { href?: string; label: string }[];
}) {
  const filters = parseFilters(searchParams);
  const facets = facetValues(products);
  const results = applyFilters(products, filters);

  return (
    <Container className="flex flex-col gap-6 py-8 md:py-10">
      <Breadcrumbs items={breadcrumbs} />
      <div className="flex flex-col gap-2">
        <h1 className="text-[34px] font-bold leading-tight md:text-[44px]">{title}</h1>
        {description ? <p className="max-w-2xl text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex gap-10">
        <Suspense>
          <FilterSidebar facets={facets} />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">{results.length} бүтээгдэхүүн</span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Suspense>
                <FilterSheet facets={facets} count={results.length} />
                <SortSelect />
              </Suspense>
            </div>
          </div>
          {results.length ? (
            <ProductGrid products={results} />
          ) : (
            <EmptyState
              title="Илэрц олдсонгүй"
              description="Шүүлтүүрээ өөрчилж эсвэл бүх бүтээгдэхүүнийг үзээрэй."
              action={
                <Button variant="outline" asChild>
                  <Link href="?">Шүүлтүүр цэвэрлэх</Link>
                </Button>
              }
            />
          )}
        </div>
      </div>
    </Container>
  );
}
