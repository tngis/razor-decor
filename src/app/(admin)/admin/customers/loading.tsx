import { ListSkeleton } from "@/features/admin/ui/skeletons";

export default function Loading() {
  return <ListSkeleton filters={0} rows={12} />;
}
