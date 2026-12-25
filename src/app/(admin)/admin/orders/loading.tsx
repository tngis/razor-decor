import { ListSkeleton } from "@/features/admin/ui/skeletons";

export default function Loading() {
  return <ListSkeleton rows={10} filters={6} />;
}
