import { ListSkeleton } from "@/features/admin/ui/skeletons";

export default function Loading() {
  return <ListSkeleton rows={6} filters={0} />;
}
