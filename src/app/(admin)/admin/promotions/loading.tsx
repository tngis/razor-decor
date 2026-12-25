import { ListSkeleton } from "@/features/admin/ui/skeletons";

export default function Loading() {
  return <ListSkeleton rows={4} filters={0} thumb />;
}
