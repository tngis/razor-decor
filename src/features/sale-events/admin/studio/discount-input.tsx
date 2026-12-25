"use client";

import { Input } from "@/features/admin/ui/input";
import { cn } from "@/lib/utils";
import type { DraftItem } from "./model";

type Discount = Pick<DraftItem, "discountType" | "value">;

const UNITS = [
  { type: "percent", sign: "%", label: "хувиар" },
  { type: "fixed", sign: "₮", label: "төгрөгөөр" },
] as const;

/** «20 [%|₮]»: how much is taken off, and in what. */
export function DiscountInput({
  label,
  value,
  onChange,
  invalid,
  describedBy,
  className,
}: {
  /** Whose discount this is, for a screen reader. */
  label: string;
  value: Discount;
  onChange: (value: Discount) => void;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Input
        type="number"
        inputMode="numeric"
        min={1}
        max={value.discountType === "percent" ? 90 : undefined}
        placeholder="—"
        aria-label={`${label}: хямдрал`}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value.value}
        onChange={(e) => onChange({ ...value, value: e.target.value })}
        className="pr-20 tabular-nums text-foreground"
      />
      <div role="group" aria-label={`${label}: хямдралын нэгж`} className="absolute inset-y-1 right-1 flex gap-0.5">
        {UNITS.map((u) => {
          const on = value.discountType === u.type;
          return (
            <button
              key={u.type}
              type="button"
              aria-pressed={on}
              aria-label={`${u.label} хасах`}
              onClick={() => onChange({ ...value, discountType: u.type })}
              className={cn("w-8 rounded-sm text-sm font-medium transition-colors", on ? "bg-page text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {u.sign}
            </button>
          );
        })}
      </div>
    </div>
  );
}
