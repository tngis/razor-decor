import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva("inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold", {
  variants: {
    tone: {
      neutral: "bg-muted text-foreground",
      solid: "bg-foreground text-background",
      success: "bg-success/12 text-success",
      warning: "bg-warning/15 text-warning",
      danger: "bg-danger/10 text-danger",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("animate-pulse rounded bg-muted", className)} {...props} />;
}

/**
 * Page widths, the same as Vonscent's: `wide` (1680px) for the header, footer
 * and product lists, `page` (1408px) for a product, the cart, checkout and the
 * blog. Text pages set their own narrower max-w.
 */
export function Container({ className, size = "wide", ...props }: React.ComponentProps<"div"> & { size?: "wide" | "page" }) {
  return <div className={cn("mx-auto w-full px-4 md:px-8", size === "wide" ? "max-w-420" : "max-w-352", className)} {...props} />;
}

/** Image placeholder until real product photography exists. */
export function PicturePlaceholder({ label, className }: { label: string; className?: string }) {
  return (
    <div
      className={cn("flex items-center justify-center rounded bg-muted text-center text-[13px] text-muted-foreground", className)}
    >
      {label}
    </div>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className={cn("tracking-tight", className)} aria-label={`${value.toFixed(1)} од`}>
      <span aria-hidden="true">{"★".repeat(full)}{"☆".repeat(5 - full)}</span>
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded bg-muted px-6 py-14 text-center", className)}>
      <h2 className="text-2xl font-semibold">{title}</h2>
      {description ? <p className="max-w-md text-muted-foreground">{description}</p> : null}
      {action}
    </div>
  );
}
