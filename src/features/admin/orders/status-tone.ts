import type { BadgeTone } from "@/features/admin/ui/badge";
import type { CncStatus, OrderStatus } from "@/types/domain";

/** One colour for each step, so a long list can be read by colour alone. The shop uses its own, quieter tones. */
export const ORDER_TONE: Record<OrderStatus, BadgeTone> = {
  pending_payment: "amber",
  paid: "sky",
  processing: "teal",
  shipped: "violet",
  delivered: "emerald",
  cancelled: "red",
  returned: "neutral",
};

export const CNC_TONE: Record<CncStatus, BadgeTone> = {
  received: "amber",
  quoting: "sky",
  quoted: "violet",
  paid: "teal",
  in_production: "sky",
  ready: "emerald",
  handed_over: "emerald",
  rejected: "red",
  quote_expired: "neutral",
};
