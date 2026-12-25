import { cn } from "@/lib/utils";

/** Two or three short choices in one rounded track, with their name before them. Radio buttons underneath, so the arrow keys work. */
export function Segment<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span aria-hidden className="text-xs text-muted-foreground">
        {label}
      </span>
      <div role="radiogroup" aria-label={label} className="flex rounded-full bg-secondary p-0.5">
        {options.map((o) => (
          <label
            key={o.value}
            className="relative flex h-9 cursor-pointer items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-cta has-checked:text-cta-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring md:h-7"
          >
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </div>
  );
}
