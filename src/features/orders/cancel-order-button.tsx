"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { cancelMyOrder } from "./customer-actions";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Цуцлах
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        {open ? (
          <SheetContent side="center" title="Энэ захиалгыг цуцлах уу?">
            <div className="flex flex-col gap-4 p-5">
              <p className="text-[15px] text-muted-foreground">Цуцалсан захиалгыг сэргээх боломжгүй. Нөөцөлсөн бараа чөлөөлөгдөнө.</p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Болих
                </Button>
                <Button
                  variant="danger"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await cancelMyOrder(orderId);
                      if ("error" in r) toast.error(r.error);
                      else {
                        toast.success("Захиалга цуцлагдлаа");
                        setOpen(false);
                        router.refresh();
                      }
                    })
                  }
                >
                  Цуцлах
                </Button>
              </div>
            </div>
          </SheetContent>
        ) : null}
      </Sheet>
    </>
  );
}
