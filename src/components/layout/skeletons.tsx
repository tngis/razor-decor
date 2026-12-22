import { Container, Skeleton } from "@/components/ui/misc";

/**
 * Shapes for the route `loading.tsx` files (Vonscent): they hold the same
 * boxes as the page to come, so content lands without the layout jumping.
 */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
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
      <div className="flex gap-10">
        <Skeleton className="hidden h-96 w-60 shrink-0 lg:block" />
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <Skeleton className="h-11 w-full" />
          <ProductGridSkeleton />
        </div>
      </div>
    </Container>
  );
}
