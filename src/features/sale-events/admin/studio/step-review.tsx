"use client";

import { ArrowRight, Check, ChevronDown, CircleAlert, CircleX, ExternalLink, Info, Square, Trash2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/features/admin/ui/button";
import { cn } from "@/lib/utils";
import { discountLabel, discountSpan, hasError, momentLabel, periodLength, timeline, type Issue, type Step } from "./model";
import { LIST, type Studio } from "./use-studio";

const LEVEL: Record<Issue["level"], { icon: LucideIcon; className: string; label: string }> = {
  error: { icon: CircleX, className: "text-danger", label: "Засах" },
  warn: { icon: CircleAlert, className: "text-warning", label: "Анхаар" },
  note: { icon: Info, className: "text-muted-foreground", label: "Мэдээлэл" },
};

/** What the button does right now. */
export const publishLabel = (startsNow: boolean) => (startsNow ? "Одоо эхлүүлэх" : "Товлох");

/** 4. Everything at a glance, what is missing, and what will happen when. */
export function StepReview({ studio, onGo, canSwitch }: { studio: Studio; onGo: (step: Step) => void; canSwitch: boolean }) {
  const { draft, issues, byId, status, mode, published, startsNow, orderLines, busy, enabled, now } = studio;
  if (!status) return null;
  const blocked = hasError(issues);
  const errors = issues.filter((i) => i.level === "error").length;
  const start = momentLabel(draft.startsAt);
  const end = momentLabel(draft.endsAt);
  const span = discountSpan(draft.items, byId);
  const moments = timeline(draft, { status, products: byId, enabled, now });

  return (
    <div className="max-w-3xl space-y-8">
      {published ? (
        <div role="status" className="space-y-3 rounded-2xl bg-success/10 p-5">
          <p className="flex items-center gap-3 text-lg font-semibold">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-background">
              <Check className="size-4" strokeWidth={2.5} aria-hidden />
            </span>
            {!enabled ? "Нийтлэгдлээ. Арга хэмжээг асаасны дараа дэлгүүрт үйлчилнэ." : published === "schedule" ? `Товлогдлоо. ${start}-д өөрөө эхэлнэ.` : "Эхэллээ. Хямдрал одоо дэлгүүрт үйлчилж байна."}
          </p>
          <div className="flex flex-wrap gap-2">
            {enabled && published === "start" ? (
              <Button asChild size="sm">
                <a href="/sale" target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Дэлгүүрт харах
                </a>
              </Button>
            ) : null}
            <Button asChild size="sm" variant="secondary">
              <Link href={LIST}>Жагсаалт руу буцах</Link>
            </Button>
          </div>
        </div>
      ) : mode === "auto" ? (
        <div role="status" className={cn("flex items-start gap-3 rounded-xl px-4 py-3", blocked ? "bg-danger/10" : "bg-success/10")}>
          {blocked ? <CircleX className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> : <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />}
          <div className="min-w-0 space-y-0.5 text-sm">
            <p className={cn("font-semibold", blocked && "text-danger")}>{blocked ? `Нийтлэхийн өмнө ${errors} зүйл засна` : "Нийтлэхэд бэлэн"}</p>
            <p className="text-pretty text-muted-foreground">
              {blocked
                ? "Доорх улаан мөрийн «Засах» дээр дарвал тухайн алхам руу очно."
                : !enabled
                  ? "Арга хэмжээ унтраалттай тул нийтэлсэн ч асаах хүртэл дэлгүүрт үйлчлэхгүй."
                  : startsNow
                  ? "«Одоо эхлүүлэх» дармагц хямдрал дэлгүүрт шууд үйлчилнэ."
                  : `«Товлох» дарвал ${start}-д өөрөө эхэлнэ. Тэр хүртэл засаж болно.`}
            </p>
          </div>
        </div>
      ) : status === "ended" ? (
        <p className="text-pretty rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          Энэ арга хэмжээ дууссан. Үргэлжлүүлэх бол дуусах хугацааг нь сунгана; шинээр зарлах бол жагсаалтаас «Хуулах» хийнэ үү.
        </p>
      ) : null}

      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Fact label="Хугацаа" step="basics" onGo={onGo} sub={periodLength(draft.startsAt, draft.endsAt)} danger={!start || !end}>
          {start && end ? `${start} – ${end}` : "Сонгоогүй"}
        </Fact>
        <Fact label="Бараа" step="products" onGo={onGo} danger={!draft.items.length}>
          {draft.items.length ? `${draft.items.length} бараа${span ? ` · ${span} хямдрал` : ""}` : "Сонгоогүй"}
        </Fact>
        <Fact
          label="Баннер"
          step="look"
          onGo={onGo}
          extra={
            draft.bannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.bannerUrl} alt="" className="aspect-[3/1] w-24 rounded-md object-cover" />
            ) : null
          }
        >
          {draft.bannerUrl ? "Бэлэн" : "Оруулаагүй"}
        </Fact>
        <Fact label="Борлуулалт" sub={orderLines ? "Энэ арга хэмжээний үнээр зарагдсан" : undefined}>
          {orderLines ? `${orderLines} захиалгын мөр` : "Хараахан алга"}
        </Fact>
      </dl>

      {issues.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Анхаарах зүйлс</h3>
          <ul className="space-y-1">
            {issues.map((issue) => {
              const { icon: Icon, className, label } = LEVEL[issue.level];
              const error = issue.level === "error";
              const look = cn("shrink-0", !error && "text-muted-foreground");
              return (
                <li key={issue.text} className={cn("flex items-center gap-3 rounded-lg py-1.5 pl-3 pr-1.5", error ? "bg-danger/10" : "bg-secondary/40")}>
                  <Icon className={cn("size-4 shrink-0", className)} aria-hidden />
                  <span className="sr-only">{label}:</span>
                  <span className={cn("min-w-0 flex-1 text-pretty py-1.5 text-sm", error && "font-medium text-danger")}>{issue.text}</span>
                  {issue.step === "review" ? (
                    canSwitch ? (
                      <Button asChild size="sm" variant="ghost" className={look}>
                        <Link href="/admin/feature-flags">
                          Асаах
                          <ArrowRight />
                        </Link>
                      </Button>
                    ) : null
                  ) : (
                    <Button type="button" size="sm" variant={error ? "secondary" : "ghost"} className={look} onClick={() => onGo(issue.step)}>
                      {error ? "Засах" : "Харах"}
                      <ArrowRight />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {draft.items.length ? (
        <details className="group rounded-2xl bg-card" open={draft.items.length <= 8}>
          <summary className="flex cursor-pointer select-none items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span>
              Хямдрах бараа <span className="font-normal tabular-nums text-muted-foreground">{draft.items.length}</span>
            </span>
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="space-y-0.5 px-2 pb-2">
            {draft.items.map((item) => {
              const p = byId.get(item.productId);
              return (
                <li key={item.productId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-md px-2 py-1.5 text-sm odd:bg-secondary/40">
                  <span className="min-w-0 truncate font-medium">{p?.name ?? "Устсан бараа"}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {item.scope === "all" ? "" : `${item.variantIds.length} хувилбар · `}
                    {item.value ? `−${discountLabel(item.discountType, item.value)}` : "хямдралгүй"}
                  </span>
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Юу болох вэ</h3>
        <ol>
          {moments.map((m, i) => {
            const present = m.key === "now";
            return (
              <li key={m.key} className="flex gap-4">
                <span aria-hidden className="flex flex-col items-center">
                  <span className={cn("mt-1 size-3 shrink-0 rounded-full", present ? "bg-cta ring-4 ring-cta/25" : "bg-muted-foreground/40")} />
                  {i < moments.length - 1 ? <span className="mt-2 w-0.5 flex-1 rounded-full bg-secondary" /> : null}
                </span>
                <div className="min-w-0 space-y-0.5 pb-5 text-sm">
                  <p className={cn("font-semibold tabular-nums", !present && "text-muted-foreground")}>{m.when}</p>
                  {m.lines.map((line) => (
                    <p key={line} className="text-pretty">
                      {line}
                    </p>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {status === "live" || status === "scheduled" ? (
        <LastRow
          title="Арга хэмжээг зогсоох"
          text={status === "live" ? "Бараа яг одоо үндсэн үнэдээ буцна. Дараа нь дахин нийтэлж болно." : "Ноорог руу буцна — дэлгүүрт юу ч өөрчлөгдөхгүй."}
        >
          <Button type="button" variant="secondary" className="text-danger" loading={busy === "stop"} disabled={busy !== null} onClick={() => void studio.stop()}>
            <Square />
            Зогсоох
          </Button>
        </LastRow>
      ) : orderLines ? null : (
        <LastRow title="Арга хэмжээг устгах" text="Баннер зурагтайгаа бүрэн устна.">
          <Button type="button" variant="secondary" className="text-danger" loading={busy === "remove"} disabled={busy !== null} onClick={() => void studio.remove()}>
            <Trash2 />
            Устгах
          </Button>
        </LastRow>
      )}
    </div>
  );
}

function LastRow({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3">
      <div className="space-y-1 text-sm">
        <p className="font-medium">{title}</p>
        <p className="text-pretty text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  );
}

/** One line of the overview, with a way to the step it is set in. */
function Fact({
  label,
  sub,
  extra,
  danger,
  step,
  onGo,
  children,
}: {
  label: string;
  sub?: string | null;
  extra?: React.ReactNode;
  danger?: boolean;
  step?: Step;
  onGo?: (step: Step) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-card p-4">
      <div className="min-w-0 flex-1 space-y-1">
        <dt className="text-[11px] font-medium uppercase tracking-[0.15em] text-muted-foreground">{label}</dt>
        <dd className={cn("text-pretty text-sm font-semibold tabular-nums", danger && "text-danger")}>{children}</dd>
        {sub ? <dd className="text-xs tabular-nums text-muted-foreground">{sub}</dd> : null}
      </div>
      {extra}
      {step && onGo ? (
        <Button type="button" size="sm" variant="ghost" className="relative -mr-2 -mt-1 h-8 px-2 text-muted-foreground before:absolute before:-inset-1.5" aria-label={`${label} — засах`} onClick={() => onGo(step)}>
          Засах
        </Button>
      ) : null}
    </div>
  );
}
