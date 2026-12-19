"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setRequestStatus } from "./actions";
import { REQUEST_STATUS_LABEL, type RequestStatus } from "./labels";

const NEXT: Record<RequestStatus, RequestStatus[]> = {
  new: ["contacted", "closed"],
  contacted: ["closed"],
  closed: ["new"],
};

export function RequestStatusActions({ kind, id, status }: { kind: "feedback" | "custom_requests"; id: string; status: RequestStatus }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      {NEXT[status].map((s) => (
        <Button
          key={s}
          size="sm"
          variant={s === "contacted" ? "primary" : s === "new" ? "ghost" : "outline"}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await setRequestStatus(kind, id, s);
              if ("error" in r) toast.error(r.error);
              else toast.success(`${REQUEST_STATUS_LABEL[s]} болголоо`);
            })
          }
        >
          {s === "new" ? "Дахин нээх" : `→ ${REQUEST_STATUS_LABEL[s]}`}
        </Button>
      ))}
    </div>
  );
}
