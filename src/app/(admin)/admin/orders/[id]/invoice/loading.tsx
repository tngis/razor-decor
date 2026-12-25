import { Bone } from "@/features/admin/ui/skeletons";

export default function Loading() {
  return (
    <div role="status" aria-label="Нэхэмжлэх ачаалж байна" className="mx-auto max-w-2xl space-y-4">
      <Bone className="h-10 w-40" />
      <Bone className="h-120 w-full rounded-lg" />
    </div>
  );
}
