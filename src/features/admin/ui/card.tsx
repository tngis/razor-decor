import { cn } from "@/lib/utils";
import { InfoTip } from "./info-tip";

/** A layer of colour on the page, without an outline. */
export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-lg bg-card", className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1 p-5 pb-4 sm:p-6 sm:pb-4", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 className={cn("text-lg font-semibold tracking-tight", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("p-5 pt-0 sm:p-6 sm:pt-0", className)} {...props} />;
}

/** Parts of a card are set apart by space alone; give it a colour (`bg-hairline`) where a line is wanted. */
export function Separator({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="separator" className={cn("h-px w-full shrink-0 bg-border", className)} {...props} />;
}

/** One titled block of a long form. */
export function FormCard({
  title,
  tip,
  aside,
  className,
  children,
}: {
  title: string;
  tip?: React.ReactNode;
  /** Right of the title. */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("space-y-4 p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-lg font-semibold">{title}</h2>
          {tip ? <InfoTip>{tip}</InfoTip> : null}
        </div>
        {aside}
      </div>
      {children}
    </Card>
  );
}
