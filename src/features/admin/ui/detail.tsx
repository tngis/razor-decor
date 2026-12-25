import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge, type BadgeTone } from "./badge";
import { Card } from "./card";
import { CopyValue } from "./copy-value";

/** The top of one order's, one request's page: what it is, where it stands, and a few facts. */
export function DetailHeader({
  title,
  tone,
  status,
  badges = [],
  children,
}: {
  title: string;
  tone: BadgeTone;
  status: string;
  /** Said beside the status, more quietly. */
  badges?: (string | null | false)[];
  /** `Fact`s. */
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
        <Badge tone={tone} className="gap-1.5 px-3 py-1 text-sm">
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          {status}
        </Badge>
        {badges.map((b) =>
          b ? (
            <Badge key={b} className="px-3 py-1 text-sm">
              {b}
            </Badge>
          ) : null,
        )}
      </div>
      {children ? (
        <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-card px-4 py-3 text-sm md:inline-grid md:auto-cols-max md:grid-flow-col md:grid-cols-none md:gap-12 md:px-5">{children}</dl>
      ) : null}
    </div>
  );
}

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * The work on the left, the sums and the buttons on the right. On a phone they
 * are one column, and `max-lg:order-N` on the cards puts what is needed first.
 */
export function DetailColumns({ main, aside }: { main: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="max-lg:contents lg:space-y-6">{main}</div>
      <div className="max-lg:contents lg:space-y-6">{aside}</div>
    </div>
  );
}

/** Who to call and where to go, each with a copy button. Lay them in a `ContactRows`. */
export function ContactRow({
  icon: Icon,
  label,
  copy,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  copy?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon aria-label={label} className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1 text-base wrap-break-word">{children}</div>
      {copy ? <CopyValue value={copy} label={label} className="flex size-10 items-center justify-center rounded-md hover:bg-accent [&_svg]:size-4" /> : null}
    </div>
  );
}

export function ContactRows({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 divide-y divide-hairline border-y border-hairline">{children}</div>;
}

/** A label and its figure in a card of sums. */
export function SumRow({ label, value, credit }: { label: string; value: React.ReactNode; credit?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-right tabular-nums", credit && "text-success")}>{value}</span>
    </div>
  );
}

/** What happened to it, oldest first. The latest stands out: that is where it is now. */
export function StatusHistory({ events, className }: { events: { label: string; note: string | null; at: string }[]; className?: string }) {
  if (events.length === 0) return null;
  return (
    <Card className={cn("p-5", className)}>
      <h2 className="mb-3 font-medium">Төлвийн түүх</h2>
      <ol className="space-y-3">
        {events.map((e, n) => (
          <li key={n} className="flex gap-3 text-sm">
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n === events.length - 1 ? "bg-foreground" : "bg-muted-foreground/50")} aria-hidden />
            <div>
              <p className="font-medium">{e.label}</p>
              {e.note ? <p className="whitespace-pre-line text-muted-foreground">{e.note}</p> : null}
              <p className="text-xs text-muted-foreground">{formatDateTime(e.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
