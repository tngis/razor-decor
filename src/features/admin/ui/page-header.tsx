import { cn } from "@/lib/utils";
import { CountBadge } from "./badge";
import { InfoTip } from "./info-tip";

/**
 * A page's title row: title, how many, and the page's own buttons on the
 * right. One sentence under it says what the page is for; anything longer
 * goes into `tip`.
 */
export function PageHeader({
  title,
  count,
  badge,
  tip,
  description,
  actions,
  className,
}: {
  title: string;
  count?: number;
  badge?: React.ReactNode;
  tip?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="min-w-0 text-2xl font-semibold">{title}</h1>
          {tip ? <InfoTip>{tip}</InfoTip> : null}
          {count !== undefined ? <CountBadge value={count} /> : null}
          {badge}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 max-md:has-[[role=search]]:w-full">{actions}</div> : null}
      </div>
      {description ? <p className="max-w-prose text-pretty text-sm text-muted-foreground">{description}</p> : null}
    </div>
  );
}
