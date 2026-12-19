"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityInput({
  value,
  onChange,
  min = 1,
  max = 99,
  className,
  label = "Тоо ширхэг",
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn("inline-flex h-11 items-center rounded border border-border-strong", className)} role="group" aria-label={label}>
      <button
        type="button"
        className="flex size-11 items-center justify-center disabled:opacity-30"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Хасах"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="flex size-11 items-center justify-center disabled:opacity-30"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Нэмэх"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
