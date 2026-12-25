import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * One choice of a list's filter, as a link, so it survives a reload, the back
 * button and being sent to a colleague. `segment` sits in a <FilterSegment>
 * (the main split of the list), `chip` stands alone.
 */
export function FilterChip({
  label,
  href,
  active,
  variant = "chip",
  count,
}: {
  label: string;
  href: string;
  active: boolean;
  variant?: "chip" | "segment";
  count?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full text-xs font-medium transition-colors md:min-h-8",
        variant === "segment" ? "min-h-10 px-3.5" : "min-h-11 px-3",
        active
          ? "bg-cta text-cta-foreground"
          : cn("text-muted-foreground hover:text-foreground", variant === "chip" && "bg-secondary"),
      )}
    >
      {label}
      {count !== undefined ? (
        <span
          className={cn(
            "min-w-5 rounded-full px-1.5 text-center text-[11px]/5 tabular-nums",
            active ? "bg-cta-foreground/15 text-cta-foreground" : "bg-foreground/10 text-foreground",
          )}
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}

/** The card that holds a list's filters. */
export function FilterPanel({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("space-y-3 rounded-2xl bg-card p-3 md:p-4", className)} {...props} />;
}
