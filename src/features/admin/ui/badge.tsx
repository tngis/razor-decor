import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** A pill. The colours are for states someone reads down a list; plain facts stay `neutral`. */
export const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium [&>svg]:size-3 [&>svg]:shrink-0", {
  variants: {
    tone: {
      neutral: "bg-secondary text-foreground",
      solid: "bg-cta text-cta-foreground",
      success: "bg-success/12 text-success",
      warning: "bg-warning/15 text-warning",
      danger: "bg-danger/12 text-danger",
      amber: "bg-amber-500/15 text-amber-800 dark:text-amber-500",
      sky: "bg-sky-500/15 text-sky-800 dark:text-sky-500",
      teal: "bg-teal-500/15 text-teal-800 dark:text-teal-400",
      violet: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
      emerald: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-500",
      red: "bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-400",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

export function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & { tone?: BadgeTone }) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** The number next to a page's title. */
export function CountBadge({ value, label = "нийт", className }: { value: number; label?: string; className?: string }) {
  return (
    <Badge className={cn("tabular-nums", className)}>
      {value.toLocaleString("mn-MN")}
      <span className="sr-only"> {label}</span>
    </Badge>
  );
}
