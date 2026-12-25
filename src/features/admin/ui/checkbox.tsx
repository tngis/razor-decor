import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A native checkbox (so it posts with its form and needs no script) under the
 * admin's look. The invisible square around it makes the tap area 44px.
 */
export function Checkbox({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <span className={cn("relative inline-flex size-4 shrink-0 align-middle", className)}>
      <input
        type="checkbox"
        className="field-edge peer size-full cursor-pointer appearance-none rounded-sm bg-secondary transition-colors before:absolute before:left-1/2 before:top-1/2 before:size-11 before:-translate-1/2 checked:bg-foreground checked:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      />
      <Check className="pointer-events-none absolute inset-0 m-auto hidden size-3.5 text-background peer-checked:block" strokeWidth={3} aria-hidden />
    </span>
  );
}
