"use client";

import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteSaleEvent, setSaleEventActive } from "./actions";

export function SaleEventRowActions({ id, isActive, orderLines }: { id: string; isActive: boolean; orderLines: number }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        aria-label={isActive ? "Идэвхгүй болгох" : "Идэвхжүүлэх"}
        title={isActive ? "Идэвхгүй болгох" : "Идэвхжүүлэх"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setSaleEventActive(id, !isActive);
            if ("error" in r) toast.error(r.error);
            else toast.success(isActive ? "Идэвхгүй болголоо" : "Идэвхжүүллээ");
          })
        }
      >
        {isActive ? <EyeOff /> : <Eye />}
      </Button>
      <Button variant="ghost" size="sm" aria-label="Засах" asChild>
        <Link href={`/admin/promotions/${id}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={orderLines ? "Идэвхгүй болгох (захиалгад ашиглагдсан)" : "Устгах"}
        title={orderLines ? "Захиалгад ашиглагдсан тул зөвхөн идэвхгүй болгоно" : "Устгах"}
        disabled={pending}
        onClick={() => {
          const msg = orderLines
            ? "Энэ арга хэмжээгээр захиалга хийгдсэн тул устгахгүй, идэвхгүй болгоно. Үргэлжлүүлэх үү?"
            : "Энэ арга хэмжээг устгах уу?";
          if (!confirm(msg)) return;
          start(async () => {
            const r = await deleteSaleEvent(id);
            if ("error" in r) toast.error(r.error);
            else toast.success(r.deactivated ? "Идэвхгүй болголоо" : "Устгалаа");
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
