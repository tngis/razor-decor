import { Badge, type BadgeTone } from "@/features/admin/ui/badge";
import { SALE_STATUS_LABEL, type SaleStatus } from "./schema";

const TONE: Record<SaleStatus, BadgeTone> = { draft: "neutral", stopped: "neutral", scheduled: "amber", live: "success", ended: "neutral" };

/** The dot says at a glance which event is working in the shop right now. */
export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return (
    <Badge tone={TONE[status]} className="gap-1.5">
      {status === "live" ? <span aria-hidden className="size-1.5 rounded-full bg-success" /> : null}
      {SALE_STATUS_LABEL[status]}
    </Badge>
  );
}
