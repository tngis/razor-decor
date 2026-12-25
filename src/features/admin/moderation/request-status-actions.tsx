"use client";

import { Check, PhoneCall, Undo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { offline } from "@/features/admin/ui/offline";
import { setRequestStatus } from "./actions";
import { REQUEST_STATUS_LABEL, type RequestStatus } from "./labels";

type Step = { to: RequestStatus; label: string; icon: typeof Check; variant: "primary" | "secondary" | "ghost" };

const STEPS: Record<RequestStatus, Step[]> = {
  new: [
    { to: "contacted", label: "Холбогдсон", icon: PhoneCall, variant: "primary" },
    { to: "closed", label: "Хаах", icon: Check, variant: "secondary" },
  ],
  contacted: [{ to: "closed", label: "Хаах", icon: Check, variant: "primary" }],
  closed: [{ to: "new", label: "Дахин нээх", icon: Undo2, variant: "ghost" }],
};

export function RequestStatusActions({ kind, id, status, who }: { kind: "feedback" | "custom_requests"; id: string; status: RequestStatus; who: string }) {
  const [pending, start] = useTransition();
  const [active, setActive] = useState<RequestStatus>();
  return (
    <div className="flex flex-wrap gap-2">
      {STEPS[status].map((s) => (
        <Button
          key={s.to}
          size="sm"
          variant={s.variant}
          aria-label={`${who}: ${s.label.toLowerCase()}`}
          loading={pending && active === s.to}
          disabled={pending}
          onClick={() => {
            setActive(s.to);
            start(async () => {
              const r = await setRequestStatus(kind, id, s.to).catch(offline);
              if ("error" in r) toast.error(r.error);
              else toast.success(`Төлөв «${REQUEST_STATUS_LABEL[s.to]}» боллоо.`);
            });
          }}
        >
          <s.icon aria-hidden /> {s.label}
        </Button>
      ))}
    </div>
  );
}
