import { ProductGridSkeleton } from "@/components/layout/skeletons";
import { Container, Skeleton } from "@/components/ui/misc";

export default function Loading() {
  return (
    <Container className="flex flex-col gap-6 py-8 md:py-10" role="status" aria-label="Ачаалж байна">
      <Skeleton className="h-[51px] w-56 md:h-[66px]" />
      <Skeleton className="h-5 w-24" />
      <ProductGridSkeleton />
    </Container>
  );
}
