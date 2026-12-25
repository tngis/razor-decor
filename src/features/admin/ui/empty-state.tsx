import { cn } from "@/lib/utils";

/** Nothing to show, why, and what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = "md",
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl bg-card px-6 text-center",
        { sm: "py-10", md: "py-16", lg: "py-24" }[size],
        className,
      )}
    >
      {Icon ? (
        <span className="flex size-14 items-center justify-center rounded-full bg-secondary">
          <Icon className="size-6 text-muted-foreground" aria-hidden />
        </span>
      ) : null}
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        {description ? <p className="mx-auto max-w-sm text-pretty text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
