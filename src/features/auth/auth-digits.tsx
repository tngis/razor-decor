"use client";

import { DigitInput } from "@/components/ui/digit-input";
import { cn } from "@/lib/utils";

/**
 * Digits on the auth pages (Vonscent's look): flat cells, only the one being
 * typed is outlined. `joined` runs them together into one field (the phone
 * number); `mask` shows dots (the passcode).
 */
export function AuthDigits({
  joined,
  mask,
  invalid,
  ...props
}: { joined?: boolean; mask?: boolean; invalid?: boolean } & Omit<React.ComponentProps<typeof DigitInput>, "children" | "className">) {
  return (
    <DigitInput {...props} aria-invalid={invalid || undefined}>
      {(cells) => (
        <div className={cn("flex justify-center", joined ? "gap-px overflow-hidden rounded-md" : "gap-2")}>
          {cells.map(({ index, char, active }) => (
            <span
              key={index}
              className={cn(
                "relative flex h-13 items-center justify-center bg-foreground/7 text-xl font-semibold tabular-nums transition-shadow duration-150",
                joined ? "min-w-0 flex-1 first:rounded-l-md last:rounded-r-md" : "w-[min(3.25rem,calc((100%-2.5rem)/6))] rounded-md",
                active && "shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]",
                invalid && "shadow-[inset_0_0_0_1.5px_var(--danger)]",
                props.disabled && "opacity-50",
              )}
            >
              {mask ? (
                <span className={cn("size-2.5 rounded-full bg-foreground transition-[opacity,scale] duration-150", char ? "scale-100 opacity-100" : "scale-50 opacity-0")} />
              ) : (
                char
              )}
              {active && !char ? <span className="absolute left-1/2 top-1/2 h-5 w-px -translate-1/2 animate-pulse bg-foreground" /> : null}
            </span>
          ))}
        </div>
      )}
    </DigitInput>
  );
}

/** Drops a pasted «+976». Not normalizePhone: it keeps the last 8 digits, so a ninth keypress would shift the number. */
export const phoneDigits = (raw: string) => {
  const digits = raw.replace(/\D/g, "");
  return digits.length > 8 ? digits.replace(/^(00)?976/, "") : digits;
};
