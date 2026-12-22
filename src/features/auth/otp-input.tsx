"use client";

import { DigitInput } from "@/components/ui/digit-input";
import { cn } from "@/lib/utils";

/** Six-digit SMS code. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  invalid,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
}) {
  return (
    <DigitInput
      length={6}
      value={value}
      onChange={onChange}
      onComplete={onComplete}
      focusWhenEmpty
      autoComplete="one-time-code"
      aria-label="Баталгаажуулах код"
      aria-invalid={invalid || undefined}
      disabled={disabled}
      className="self-start"
    >
      {(cells) => (
        <div className="flex gap-2">
          {cells.map(({ index, char, active }) => (
            <span
              key={index}
              className={cn(
                "flex h-13 w-11 items-center justify-center rounded border border-border-strong bg-background text-xl font-semibold tabular-nums sm:w-12",
                active && "border-foreground ring-1 ring-foreground",
                invalid && "border-danger",
                disabled && "opacity-50",
              )}
            >
              {char ?? (active ? <span className="h-6 w-px animate-pulse bg-foreground" /> : null)}
            </span>
          ))}
        </div>
      )}
    </DigitInput>
  );
}
