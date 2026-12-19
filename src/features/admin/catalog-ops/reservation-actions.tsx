"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelUnpaidOrder, runReservationExpiry } from "./actions";

export function RunExpiryButton({ expiredCount }: { expiredCount: number }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant={expiredCount ? "primary" : "outline"}
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await runReservationExpiry();
          if ("error" in r) toast.error(r.error);
          else toast.success(r.message ?? "Дууслаа");
        })
      }
    >
      Хугацаа дууссаныг одоо суллах{expiredCount ? ` (${expiredCount})` : ""}
    </Button>
  );
}

export function CancelOrderButton({ orderId, orderNumber }: { orderId: string; orderNumber: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-danger"
      disabled={pending}
      onClick={() => {
        if (!confirm(`${orderNumber} захиалгыг цуцалж, түгжсэн бүх барааг суллах уу? Ашигласан оноо буцаагдана.`)) return;
        start(async () => {
          const r = await cancelUnpaidOrder({ orderId });
          if ("error" in r) toast.error(r.error);
          else toast.success(r.message ?? "Цуцаллаа");
        });
      }}
    >
      Захиалга цуцлах
    </Button>
  );
}

function remaining(expiresAt: number, now: number) {
  const diff = expiresAt - now;
  const mins = Math.round(Math.abs(diff) / 60_000);
  const text = mins >= 60 ? `${Math.floor(mins / 60)} ц ${mins % 60} мин` : `${mins} мин`;
  return diff > 0 ? { expired: false, text: `${text} үлдсэн` } : { expired: true, text: `${text} өмнө дууссан` };
}

/** Live "12 мин үлдсэн" / "5 мин өмнө дууссан"; seeded with the server time to avoid hydration drift. */
export function TimeLeft({ expiresAt, serverNow }: { expiresAt: string; serverNow: number }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const r = remaining(new Date(expiresAt).getTime(), now);
  return <span className={r.expired ? "font-semibold text-warning" : "text-muted-foreground"}>{r.text}</span>;
}
