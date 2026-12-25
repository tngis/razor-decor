import { ListSkeleton } from "@/features/admin/ui/skeletons";

export default function Loading() {
  return <ListSkeleton filters={3} rows={6} />;
}
