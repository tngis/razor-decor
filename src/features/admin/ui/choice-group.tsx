import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type Choice<T extends string> = { value: T; label: string; hint?: string; disabled?: boolean };

/** Two to four choices that are all in view, each with a line on what it does. Radio buttons underneath, so the arrow keys work. */
export function ChoiceGroup<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  name: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid auto-cols-fr grid-flow-col gap-1.5", className)}>
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "relative flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-md border border-transparent bg-secondary p-2 text-center text-sm/tight font-medium text-muted-foreground transition-colors",
            "hover:border-muted-foreground/50 hover:text-foreground has-checked:border-foreground has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
            o.disabled && "pointer-events-none opacity-50",
          )}
        >
          <input type="radio" name={name} value={o.value} checked={o.value === value} disabled={o.disabled} onChange={() => onChange(o.value)} className="peer sr-only" />
          <Check aria-hidden className="absolute right-1.5 top-1.5 hidden size-3.5 peer-checked:block" />
          {o.label}
          {o.hint ? <span className="mt-0.5 text-[11px] font-normal max-sm:hidden">{o.hint}</span> : null}
        </label>
      ))}
    </div>
  );
}
