"use client";

import { ArrowLeft, ArrowRight, CircleAlert } from "lucide-react";
import { useState } from "react";
import { BackLink } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SaleStatusBadge } from "../status-badge";
import { hasError, openingStep, STEP_HINT, STEP_LABEL, STEPS, stepState, type Issue, type Step } from "./model";
import { StepBasics } from "./step-basics";
import { StepLook } from "./step-look";
import { StepProducts } from "./step-products";
import { publishLabel, StepReview } from "./step-review";
import { StudioStepper } from "./studio-stepper";
import { LIST, useStudio, type Studio } from "./use-studio";

/**
 * One sale event on a page of its own, step by step: what and when, which
 * products, how it looks in the shop, publish. The steps are a way through and
 * not a gate: an event that exists can be opened at any of them.
 */
export function EventStudio({
  copyOf,
  initialStep,
  canSwitch,
  ...input
}: Parameters<typeof useStudio>[0] & {
  copyOf?: string;
  initialStep?: string;
  /** May switch sales on, when they are off. */
  canSwitch: boolean;
}) {
  const studio = useStudio(input);
  const { draft, issues, status, mode, dirty, busy, uploading, startsNow, published } = studio;
  const [step, setStep] = useState<Step>(() => openingStep(initialStep, issues, status));
  const index = STEPS.indexOf(step);
  const prev = STEPS[index - 1];
  const next = STEPS[index + 1];

  // What is wrong with a step is said on its dot and over it; the review has its own list.
  const issuesOf = (s: Step): Issue[] => (status && s !== "review" ? issues.filter((i) => i.step === s && i.level !== "note") : []);
  const isReview = step === "review";
  const blocked = isReview && mode === "auto" && hasError(issues);

  function go(to: Step) {
    if (to === step || mode === "create") return;
    if (mode === "auto") void studio.autosave();
    setStep(to);
    window.history.replaceState(null, "", `?step=${to}`);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-2">
      {studio.dialogs[0]}
      {studio.dialogs[1]}

      <header className="sticky top-14 z-30 -mx-4 -mt-8 space-y-4 bg-page px-4 pb-2 pt-4 lg:top-0">
        <div className="flex items-center gap-3">
          <BackLink href={LIST} className="size-9 shrink-0 justify-center rounded-full bg-secondary before:-inset-1">
            <span className="sr-only">Арга хэмжээний жагсаалт руу буцах</span>
          </BackLink>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight">{draft.name.trim() || "Шинэ арга хэмжээ"}</h1>
            {status ? <SaleStatusBadge status={status} /> : null}
            <SaveStatus studio={studio} />
          </div>
        </div>
        <StudioStepper current={step} stateOf={(s) => stepState(s, issues, status)} issuesOf={issuesOf} locked={mode === "create"} onSelect={go} />
      </header>

      {mode === "create" && copyOf ? (
        <p className="text-pretty rounded-xl bg-secondary px-4 py-2.5 text-sm text-muted-foreground">«{copyOf}»-аас бараа, хямдрал, баннер, тайлбар хуулагдлаа. Хугацаагаа сонгоод үргэлжлүүлнэ үү.</p>
      ) : null}

      <section aria-labelledby="studio-step" className="space-y-5">
        <div className="space-y-1">
          <h2 id="studio-step" className="text-balance text-xl font-semibold tracking-tight">
            <span className="sr-only">
              Алхам {index + 1} / {STEPS.length}:{" "}
            </span>
            {STEP_LABEL[step]}
          </h2>
          <p className="max-w-2xl text-pretty text-sm text-muted-foreground">{isReview && mode === "manual" ? "Юу болж байгаа, юу болох." : STEP_HINT[step]}</p>
        </div>

        {issuesOf(step).length ? (
          <ul className="space-y-1">
            {issuesOf(step).map((x) => (
              <li
                key={x.text}
                className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium", x.level === "error" ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning")}
              >
                <CircleAlert className="size-4 shrink-0" aria-hidden />
                {x.text}
              </li>
            ))}
          </ul>
        ) : null}

        {step === "basics" ? <StepBasics studio={studio} /> : null}
        {step === "products" ? <StepProducts studio={studio} /> : null}
        {step === "look" ? <StepLook studio={studio} onGo={go} /> : null}
        {isReview ? <StepReview studio={studio} onGo={go} canSwitch={canSwitch} /> : null}
      </section>

      {/* One bar for going on, saving and publishing, always in view. The card shown after publishing has its own links. */}
      {isReview && published && !dirty ? null : (
        <nav aria-label="Алхам солих" className="sticky bottom-3 z-30 mt-8! flex items-center gap-2 rounded-2xl bg-card/85 p-2 shadow-lift backdrop-blur md:bottom-4">
          {prev ? (
            <Button type="button" variant="ghost" className="px-3" aria-label={`Өмнөх: ${STEP_LABEL[prev]}`} onClick={() => go(prev)}>
              <ArrowLeft />
              <span className="max-sm:hidden">Өмнөх</span>
            </Button>
          ) : null}
          <p role="status" className={cn("min-w-0 flex-1 text-pretty px-2 text-sm", blocked ? "text-danger" : "text-muted-foreground")}>
            {mode === "manual" && dirty ? (
              <>
                <span className="font-medium text-foreground">Хадгалаагүй өөрчлөлт</span>
                {status === "live" ? <span className="max-sm:hidden"> · хадгалмагц дэлгүүрт шууд нөлөөлнө</span> : null}
              </>
            ) : blocked ? (
              "Нийтлэхийн өмнө улаан мөрүүдийг засна уу."
            ) : (
              <span className="tabular-nums">
                {index + 1} / {STEPS.length}
              </span>
            )}
          </p>

          {mode === "manual" && dirty ? (
            <>
              <Button type="button" variant="ghost" className="px-3" disabled={busy !== null} onClick={studio.revert}>
                Болих
              </Button>
              <Button type="button" className="px-4" loading={busy === "save"} disabled={busy !== null || uploading} onClick={() => void studio.saveChanges()}>
                Хадгалах
              </Button>
            </>
          ) : null}

          {mode === "create" ? (
            <Button type="button" className="px-4" loading={busy === "create"} onClick={() => void studio.create()}>
              Үргэлжлүүлэх
              <ArrowRight />
            </Button>
          ) : null}

          {mode === "auto" && isReview ? (
            <Button type="button" className="px-4" loading={busy === "publish"} disabled={blocked || busy !== null || uploading} onClick={() => void studio.publish()}>
              {publishLabel(startsNow)}
            </Button>
          ) : null}

          {mode !== "create" && next ? (
            <Button
              type="button"
              variant={mode === "auto" ? "primary" : "secondary"}
              className={cn("min-w-0 px-4", mode === "manual" && dirty && "max-sm:hidden")}
              aria-label={`Дараах: ${STEP_LABEL[next]}`}
              onClick={() => go(next)}
            >
              <span className="truncate">{STEP_LABEL[next]}</span>
              <ArrowRight />
            </Button>
          ) : null}
        </nav>
      )}
    </div>
  );
}

/** Whether what is on the screen is also in the database. Always in view. */
function SaveStatus({ studio: { mode, dirty, save, autosave, saveChanges } }: { studio: Studio }) {
  const failed = save.kind === "error" || (save.kind === "invalid" && dirty);
  return (
    <p role="status" className={cn("text-xs tabular-nums", failed ? "text-danger" : "text-muted-foreground")}>
      {mode === "create" ? (
        "Хараахан хадгалагдаагүй"
      ) : save.kind === "saving" ? (
        "Хадгалж байна…"
      ) : save.kind === "error" ? (
        <>
          {save.message}{" "}
          <button type="button" className="underline underline-offset-4" onClick={() => void (mode === "auto" ? autosave() : saveChanges())}>
            Дахин оролдох
          </button>
        </>
      ) : save.kind === "invalid" && dirty ? (
        `Хадгалагдаагүй — ${save.message}`
      ) : dirty ? (
        "Хадгалаагүй өөрчлөлт"
      ) : save.kind === "saved" ? (
        `Хадгалагдлаа · ${formatDate(new Date(save.at), "HH:mm")}`
      ) : (
        "Хадгалагдсан"
      )}
    </p>
  );
}
