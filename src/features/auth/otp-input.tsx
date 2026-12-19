"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

/** Six one-digit boxes; supports paste and SMS autofill (autocomplete="one-time-code"). */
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
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const set = (next: string) => {
    const clean = next.replace(/\D/g, "").slice(0, 6);
    onChange(clean);
    if (clean.length === 6) onComplete?.(clean);
    refs.current[Math.min(clean.length, 5)]?.focus();
  };

  return (
    <div className="flex gap-2" role="group" aria-label="Баталгаажуулах код">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={i === 0 ? 6 : 1}
          disabled={disabled}
          aria-label={`${i + 1}-р орон`}
          aria-invalid={invalid}
          className={cn(
            "h-13 w-11 rounded border border-border-strong bg-background text-center text-xl font-semibold focus-visible:border-foreground focus-visible:outline-none sm:w-12",
            invalid && "border-danger",
          )}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            if (v.length > 1) return set(v); // paste / autofill
            set(value.slice(0, i) + v + value.slice(i + 1));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) {
              e.preventDefault();
              set(value.slice(0, i - 1));
            }
          }}
        />
      ))}
    </div>
  );
}

