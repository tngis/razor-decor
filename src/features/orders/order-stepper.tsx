import { CheckCircle2, Clock, PackageCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/domain";

const STEPS = [
  { label: "Захиалсан", icon: Clock },
  { label: "Баталгаажсан", icon: CheckCircle2 },
  { label: "Хүргэлтэнд", icon: Truck },
  { label: "Хүргэгдсэн", icon: PackageCheck },
] as const;

/** How far an order got; nothing is filled until it is paid (Vonscent). */
export function stepIndex(status: OrderStatus): number {
  switch (status) {
    case "paid":
    case "processing":
      return 1;
    case "shipped":
      return 2;
    case "delivered":
    case "returned":
      return 3;
    default:
      return -1;
  }
}

export function OrderStepper({ status, pickup }: { status: OrderStatus; pickup?: boolean }) {
  if (status === "cancelled") return null;
  const at = stepIndex(status);
  return (
    <ol className="flex items-center" aria-label="Захиалгын явц">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const done = i <= at;
        const label = pickup && i === 2 ? "Бэлэн" : pickup && i === 3 ? "Хүлээлгэн өгсөн" : s.label;
        return (
          <li key={s.label} className="flex flex-1 items-center last:flex-none">
            <span className="flex flex-col items-center gap-1">
              <span className={cn("flex size-8 items-center justify-center rounded-full border", done ? "border-foreground bg-foreground text-background" : "border-border-strong text-muted-foreground")}>
                <Icon className="size-4" aria-hidden />
              </span>
              <span className={cn("whitespace-nowrap text-[11px]", done ? "font-medium" : "text-muted-foreground")}>{label}</span>
            </span>
            {i < STEPS.length - 1 ? <span className={cn("mx-1 mb-5 h-0.5 flex-1", i < at ? "bg-foreground" : "bg-border")} aria-hidden /> : null}
          </li>
        );
      })}
    </ol>
  );
}
