"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteProduct, setProductActive } from "./actions";

export function ProductDangerZone({ productId, isActive, orderCount }: { productId: string; isActive: boolean; orderCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <section className="flex flex-col gap-3 rounded border border-danger/40 p-5">
      <h2 className="text-lg font-semibold">Нуух / устгах</h2>
      <p className="text-sm text-muted-foreground">
        Нуусан бараа дэлгүүрт харагдахгүй ч захиалгын түүх хэвээр үлдэнэ.
        {orderCount ? ` ${orderCount} захиалгад орсон тул бүр мөсөн устгах боломжгүй.` : " Захиалгад ороогүй тул бүр мөсөн устгаж болно."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await setProductActive(productId, !isActive);
              if ("error" in r) toast.error(r.error);
              else toast.success(isActive ? "Бараа нуугдлаа" : "Бараа идэвхжлээ");
            })
          }
        >
          {isActive ? "Нуух (идэвхгүй болгох)" : "Идэвхжүүлэх"}
        </Button>
        {orderCount === 0 ? (
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (!confirm("Бараа, түүний variant, зургийг бүр мөсөн устгах уу? Буцаах боломжгүй.")) return;
              start(async () => {
                const r = await deleteProduct(productId);
                if ("error" in r) toast.error(r.error);
                else {
                  toast.success("Бараа устгагдлаа");
                  router.push("/admin/products");
                }
              });
            }}
          >
            Устгах
          </Button>
        ) : null}
      </div>
    </section>
  );
}
