"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { OrderStatus } from "@/types/domain";
import { markOrderPaidManually, setOrderStatus } from "../actions";

type Transition = { to: OrderStatus; label: string; hint: string; confirm?: string; variant?: "primary" | "outline" | "danger"; superOnly?: boolean };

/** Vonscent's per-status buttons, on Razor's statuses (the SQL enforces the same table). */
const TRANSITIONS: Partial<Record<OrderStatus, Transition[]>> = {
  pending_payment: [
    { to: "cancelled", label: "Захиалга цуцлах", hint: "Нөөцөлсөн бараа чөлөөлөгдөнө.", confirm: "Төлөгдөөгүй захиалгыг цуцлах уу?", variant: "danger" },
  ],
  paid: [
    { to: "processing", label: "Бэлдсэн гэж тэмдэглэх", hint: "Бараа савлагдаж, хүргэлтэд бэлэн болсон." },
    { to: "shipped", label: "Хүргэлтэд гаргах", hint: "Хэрэглэгчид «хүргэлтэнд гарлаа» SMS очно." },
    { to: "cancelled", label: "Захиалга цуцлах", hint: "Бараа нөөцөд буцна, ашигласан оноо эргэж, олгосон оноо хасагдана. Мөнгийг гараар буцаана.", confirm: "Төлөгдсөн захиалгыг цуцлах уу? Мөнгө буцаах шаардлагатай болно.", variant: "danger" },
  ],
  processing: [
    { to: "shipped", label: "Хүргэлтэд гаргах", hint: "Хэрэглэгчид «хүргэлтэнд гарлаа» SMS очно." },
    { to: "paid", label: "Бэлдсэнийг буцаах", hint: "Бэлдэх захиалгын жагсаалт руу буцна.", variant: "outline" },
    { to: "cancelled", label: "Захиалга цуцлах", hint: "Бараа нөөцөд буцна, ашигласан оноо эргэж, олгосон оноо хасагдана. Мөнгийг гараар буцаана.", confirm: "Төлөгдсөн захиалгыг цуцлах уу? Мөнгө буцаах шаардлагатай болно.", variant: "danger" },
  ],
  shipped: [
    { to: "delivered", label: "Хүргэгдсэн гэж бүртгэх", hint: "Хэрэглэгч үнэлгээ өгөх боломжтой болно." },
    { to: "processing", label: "Хүргэлтээс буцаасан", hint: "Хүргэгч барааг буцааж авчирсан (хүлээн аваагүй).", confirm: "Хүргэлтээс буцаасан гэж бүртгэх үү?", variant: "outline" },
    { to: "cancelled", label: "Захиалга цуцлах", hint: "Бараа нөөцөд буцна, ашигласан оноо эргэж, олгосон оноо хасагдана. Мөнгийг гараар буцаана.", confirm: "Хүргэлтэнд гарсан захиалгыг цуцлах уу?", variant: "danger" },
  ],
  delivered: [
    { to: "returned", label: "Буцаалт бүртгэх", hint: "Хэрэглэгч барааг буцаасан.", confirm: "Буцаалт бүртгэх үү?", variant: "outline" },
    { to: "shipped", label: "Хүргэлт рүү буцаах", hint: "Андуурч бүртгэсэн бол (супер админ).", confirm: "Хүргэгдсэн төлөвийг буцаах уу?", variant: "outline", superOnly: true },
  ],
};

export function OrderStatusControl({ orderId, status, superAdmin }: { orderId: string; status: OrderStatus; superAdmin: boolean }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState<Transition | null>(null);
  const options = (TRANSITIONS[status] ?? []).filter((t) => !t.superOnly || superAdmin);

  function run(t: Transition) {
    start(async () => {
      const r = await setOrderStatus(orderId, t.to, note);
      if ("error" in r) toast.error(r.error);
      else {
        toast.success(`${t.label}: амжилттай`);
        setNote("");
      }
      setConfirming(null);
    });
  }

  if (!options.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Захиалга {status === "cancelled" ? "цуцлагдсан" : status === "returned" ? "буцаагдсан" : "хүргэгдэж дууссан"} тул цаашид төлөв өөрчлөгдөхгүй.
        {status === "delivered" ? "" : " Андуурсан бол супер админд хандана уу."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {status === "pending_payment" ? <MarkPaid orderId={orderId} /> : null}
      {options.map((t) => (
        <div key={t.to + t.label} className="flex flex-col gap-1">
          <Button variant={t.variant ?? "primary"} block disabled={pending} onClick={() => (t.confirm ? setConfirming(t) : run(t))}>
            {t.label}
          </Button>
          <span className="text-[12px] text-muted-foreground">{t.hint}</span>
        </div>
      ))}
      <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Тэмдэглэл (заавал биш)" aria-label="Төлөвийн тэмдэглэл" className="h-10 text-sm" />

      <Sheet open={!!confirming} onOpenChange={(o) => !o && setConfirming(null)}>
        {confirming ? (
          <SheetContent side="center" title={confirming.confirm ?? confirming.label}>
            <div className="flex flex-col gap-4 p-5">
              <p className="text-[15px] text-muted-foreground">{confirming.hint}</p>
              {note ? <p className="text-sm">Тэмдэглэл: {note}</p> : null}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setConfirming(null)}>
                  Болих
                </Button>
                <Button variant={confirming.variant === "danger" ? "danger" : "primary"} disabled={pending} onClick={() => run(confirming)}>
                  {confirming.label}
                </Button>
              </div>
            </div>
          </SheetContent>
        ) : null}
      </Sheet>
    </div>
  );
}

function MarkPaid({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1 rounded bg-warning/10 p-3">
      <span className="text-sm font-medium">Төлбөр төлөгдөөгүй</span>
      <span className="text-[12px] text-muted-foreground">Дансаар эсвэл бэлнээр төлсөн бол гараар тэмдэглэнэ. QPay-ээр төлөгдвөл автоматаар шинэчлэгдэнэ.</span>
      <Button size="sm" variant="outline" className="mt-1" onClick={() => setOpen(true)}>
        Төлсөн гэж тэмдэглэх
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        {open ? (
          <SheetContent side="center" title="Төлсөн гэж тэмдэглэх үү?">
            <div className="flex flex-col gap-4 p-5">
              <p className="text-[15px] text-muted-foreground">Мөнгө орж ирснийг шалгасан эсэхээ нягтална уу. Нөөц хасагдаж, захиалга «Бэлдэх» жагсаалтад орно.</p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Болих
                </Button>
                <Button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await markOrderPaidManually(orderId);
                      if ("error" in r) toast.error(r.error);
                      else toast.success("Төлсөн гэж тэмдэглэлээ");
                      setOpen(false);
                    })
                  }
                >
                  Төлсөн
                </Button>
              </div>
            </div>
          </SheetContent>
        ) : null}
      </Sheet>
    </div>
  );
}
