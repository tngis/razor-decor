import { Container, Skeleton } from "@/components/ui/misc";
import { PRODUCT_GRID } from "@/features/catalog/components/product-grid-class";

/**
 * Shapes for the route `loading.tsx` files (Vonscent): they hold the same
 * boxes as the page to come, so content lands without the layout jumping.
 */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={PRODUCT_GRID}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-5 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <Container className="flex flex-col gap-6 py-8 md:py-10" role="status" aria-label="Ачаалж байна">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-[42px] w-64 max-w-full md:h-[55px]" />
      <Skeleton className="h-11 w-full max-w-xl" />
      <ProductGridSkeleton />
    </Container>
  );
}
