"use client";

import { cn } from "@/lib/utils";
import { Checkbox } from "./checkbox";

/** A filled row that is one big checkbox. */
export function CheckRow({ label, hint, className, ...props }: { label: React.ReactNode; hint?: React.ReactNode } & Omit<React.ComponentProps<typeof Checkbox>, "className"> & { className?: string }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm transition-colors hover:bg-accent md:min-h-9", className)}>
      <Checkbox {...props} />
      <span className="min-w-0">
        <span className="block truncate">{label}</span>
        {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
    </label>
  );
}

/** Any number of choices out of a list, all in view. */
export function MultiCheck({
  label,
  options,
  selected,
  onToggle,
  empty = "Хоосон",
  className,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  empty?: React.ReactNode;
  className?: string;
}) {
  if (options.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", className)}>
      {options.map((o) => (
        <CheckRow key={o.value} label={o.label} checked={selected.includes(o.value)} onChange={() => onToggle(o.value)} />
      ))}
    </div>
  );
}
