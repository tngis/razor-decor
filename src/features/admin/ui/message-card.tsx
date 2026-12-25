import { CalendarClock, Users } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { Badge, type BadgeTone } from "./badge";
import { Card } from "./card";
import { LongText } from "./long-text";

/** One message sent to customers: what it said, to whom and when, and how many it reached. */
export function MessageCard({
  icon: Icon,
  title,
  badge,
  text,
  meta,
  at,
  reached,
  rest,
  error,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge: { label: string; tone: BadgeTone };
  text: string | null;
  /** Said before the date: the audience, the link, who sent it. */
  meta: (string | null | undefined)[];
  at: string;
  reached: string;
  /** After `reached`, more quietly. */
  rest?: string;
  error?: string | null;
}) {
  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 font-medium wrap-anywhere">{title}</h2>
            <Badge tone={badge.tone}>{badge.label}</Badge>
          </div>
          {text ? <LongText>{text}</LongText> : null}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {meta.filter(Boolean).map((m) => (
              <span key={m} className="wrap-anywhere">
                {m}
              </span>
            ))}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <CalendarClock className="size-3.5" aria-hidden />
              {formatDateTime(at)}
            </span>
          </p>
        </div>
      </div>
      <p className="flex items-center gap-2 rounded-lg bg-secondary/60 px-3 py-2 text-sm tabular-nums">
        <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          {reached}
          {rest ? <span className="text-muted-foreground"> · {rest}</span> : null}
        </span>
      </p>
      {error ? <p className="text-xs text-danger wrap-anywhere">Сүүлийн алдаа: {error}</p> : null}
    </Card>
  );
}
