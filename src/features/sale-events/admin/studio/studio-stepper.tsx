"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { STEP_LABEL, STEPS, type Issue, type Step } from "./model";

type State = "done" | "todo" | "attention";
const STATE_LABEL: Record<State, string> = { done: "бэлэн", todo: "хийгээгүй", attention: "анхаарах зүйлтэй" };

/**
 * The steps in a row: a tick on what is ready, a dot on what needs a look (red
 * when it keeps the event from being published), with the reason on hover. On a
 * phone only the circles; the step's own title is right below.
 */
export function StudioStepper({
  current,
  stateOf,
  issuesOf,
  locked,
  onSelect,
}: {
  current: Step;
  stateOf: (step: Step) => State;
  issuesOf: (step: Step) => Issue[];
  /** The event does not exist yet: only the first step is open. */
  locked: boolean;
  onSelect: (step: Step) => void;
}) {
  return (
    <nav aria-label="Алхмууд">
      <ol className="flex items-center gap-1.5 md:gap-2">
        {STEPS.map((step, i) => {
          const selected = step === current;
          const state = stateOf(step);
          const issues = issuesOf(step);
          const last = i === STEPS.length - 1;
          return (
            <li key={step} className={cn("flex items-center gap-1.5 md:gap-2", !last && "flex-1")}>
              <span className="group/step relative inline-flex shrink-0">
                <button
                  type="button"
                  disabled={locked && !selected}
                  aria-current={selected ? "step" : undefined}
                  onClick={() => onSelect(step)}
                  className="relative flex shrink-0 items-center gap-2 rounded-full p-0.5 before:absolute before:-inset-x-1 before:-inset-y-2.5 hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-40 lg:pr-2.5"
                >
                  <span
                    className={cn(
                      "relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                      selected ? "bg-cta text-cta-foreground" : state === "done" ? "bg-secondary text-foreground" : "bg-secondary text-muted-foreground",
                    )}
                  >
                    {!selected && state === "done" ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : i + 1}
                    {!selected && state === "attention" ? (
                      <span className={cn("absolute -right-0.5 -top-0.5 size-2 rounded-full ring-2 ring-page", issues.some((x) => x.level === "error") ? "bg-danger" : "bg-warning")} />
                    ) : null}
                  </span>
                  <span className={cn("whitespace-nowrap text-[13px] max-lg:sr-only", selected ? "font-semibold" : "text-muted-foreground")}>{STEP_LABEL[step]}</span>
                  <span className="sr-only">
                    {selected ? " — одоо" : ` — ${STATE_LABEL[state]}`}
                    {issues.length ? `: ${issues.map((x) => x.text).join("; ")}` : ""}
                  </span>
                </button>
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute top-full z-50 mt-2 hidden w-max max-w-64 rounded-md bg-popover px-3 py-2 text-xs/relaxed shadow-lift group-hover/step:block group-has-focus-visible/step:block",
                    i === 0 ? "left-0" : last ? "right-0" : "left-1/2 -translate-x-1/2",
                    !issues.length && "lg:hidden!",
                  )}
                >
                  <span className="block font-medium">{STEP_LABEL[step]}</span>
                  {issues.map((x) => (
                    <span key={x.text} className="flex items-start gap-1.5">
                      <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", x.level === "error" ? "bg-danger" : "bg-warning")} />
                      {x.text}
                    </span>
                  ))}
                </span>
              </span>
              {last ? null : <span aria-hidden className="h-px min-w-3 flex-1 bg-hairline" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
