import { cn } from "@/lib/utils";
import { Card } from "./card";

/** One figure in its own card: the number, then what it counts. `warn` when it asks for something to be done, `bad` for a loss. */
export function Stat({
  value,
  label,
  hint,
  warn,
  bad,
  className,
}: {
  value: React.ReactNode;
  label: string;
  hint?: React.ReactNode;
  warn?: boolean;
  bad?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("p-5", className)}>
      <p className={cn("text-xl font-semibold tracking-tight sm:text-2xl", "tabular-nums", warn && "text-warning", bad && "text-danger")}>{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}
