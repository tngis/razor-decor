import { Skeleton } from "@/components/ui/misc";

/** The account menu lives in the layout and stays put; only the panel loads. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Ачаалж байна">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  );
}
