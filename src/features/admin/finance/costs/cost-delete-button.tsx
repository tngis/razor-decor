"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteCost } from "./actions";

export function CostDeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label="Устгах"
      title="Устгах"
      disabled={pending}
      onClick={() => {
        if (!confirm("Энэ зардлыг устгах уу? Хавсаргасан баримт мөн устна.")) return;
        start(async () => {
          const r = await deleteCost(id);
          if ("error" in r) return void toast.error(r.error);
          toast.success("Устгалаа");
          router.refresh();
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}
