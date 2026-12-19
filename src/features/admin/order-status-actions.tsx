"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ORDER_STATUS_LABEL } from "@/features/orders/status";
import type { OrderStatus } from "@/types/domain";
import { setOrderStatus } from "./actions";

const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending_payment: ["cancelled"],
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["returned"],
};

export function OrderStatusActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [pending, start] = useTransition();
  const options = NEXT[status] ?? [];
  if (!options.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((s) => (
        <Button
          key={s}
          variant={s === "cancelled" || s === "returned" ? "outline" : "primary"}
          disabled={pending}
          onClick={() => {
            if ((s === "cancelled" || s === "returned") && !confirm(`${ORDER_STATUS_LABEL[s]} болгох уу?`)) return;
            start(async () => {
              const r = await setOrderStatus(orderId, s);
              if ("error" in r) toast.error(r.error);
              else toast.success(`${ORDER_STATUS_LABEL[s]} болголоо`);
            });
          }}
        >
          → {ORDER_STATUS_LABEL[s]}
        </Button>
      ))}
    </div>
  );
}
