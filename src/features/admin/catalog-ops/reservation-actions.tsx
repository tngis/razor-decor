"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { offline } from "@/features/admin/ui/offline";
import { cancelUnpaidOrder, runReservationExpiry } from "./actions";

export function RunExpiryButton({ expired }: { expired: number }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant={expired ? "primary" : "secondary"}
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await runReservationExpiry().catch(offline);
          if ("error" in r) toast.error(r.error);
          else toast.success(r.message ?? "Дууслаа");
        })
      }
    >
      Хугацаа дууссаныг суллах{expired ? ` (${expired})` : ""}
    </Button>
  );
}

export function CancelOrderButton({ orderId, orderNumber }: { orderId: string; orderNumber: string }) {
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  return (
    <>
      {confirmDialog}
      <Button
        variant="ghost"
        size="sm"
        className="text-danger hover:bg-danger/10"
        loading={pending}
        aria-label={`${orderNumber} захиалгыг цуцлах`}
        onClick={async () => {
          const ok = await confirm({
            title: `${orderNumber} захиалгыг цуцлах уу?`,
            description: "Түгжсэн бүх бараа нь суллагдаж, ашигласан оноо буцаагдана.",
            confirmLabel: "Захиалга цуцлах",
            destructive: true,
          });
          if (!ok) return;
          start(async () => {
            const r = await cancelUnpaidOrder({ orderId }).catch(offline);
            if ("error" in r) toast.error(r.error);
            else toast.success(r.message ?? "Цуцаллаа");
          });
        }}
      >
        Цуцлах
      </Button>
    </>
  );
}

function remaining(expiresAt: number, now: number) {
  const diff = expiresAt - now;
  const mins = Math.round(Math.abs(diff) / 60_000);
  const text = mins >= 60 ? `${Math.floor(mins / 60)} ц ${mins % 60} мин` : `${mins} мин`;
  return diff > 0 ? { expired: false, text: `${text} үлдсэн` } : { expired: true, text: `${text} өмнө дууссан` };
}

/** Live "12 мин үлдсэн" / "5 мин өмнө дууссан"; starts from the server's time so that both render the same. */
export function TimeLeft({ expiresAt, serverNow }: { expiresAt: string; serverNow: number }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const r = remaining(new Date(expiresAt).getTime(), now);
  return <span className={r.expired ? "font-medium text-warning" : "text-muted-foreground"}>{r.text}</span>;
}
