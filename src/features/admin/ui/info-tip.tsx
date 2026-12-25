"use client";

import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

const EDGE = 16;

/** Moves the bubble back into the screen, or the dialog it is in: on a phone the «i» can be right at the edge. */
function keepInside({ currentTarget: tip }: React.SyntheticEvent<HTMLElement>) {
  const bubble = tip.lastElementChild as HTMLElement;
  bubble.style.translate = "";
  const { left, right } = bubble.getBoundingClientRect();
  const box = tip.closest("[role=dialog]")?.getBoundingClientRect() ?? { left: 0, right: document.documentElement.clientWidth };
  const shift = Math.max(Math.min(0, box.right - EDGE - right), box.left + EDGE - left);
  if (right > left && (shift < 0 || left < box.left + EDGE)) bubble.style.translate = `${shift}px`;
}

/**
 * A longer explanation behind a small «i», for people who want it. Opens on
 * hover, on keyboard focus and on a tap (which focuses the button).
 */
export function InfoTip({
  children,
  label = "Тайлбар",
  align = "start",
  className,
}: {
  children: React.ReactNode;
  label?: string;
  align?: "start" | "end";
  className?: string;
}) {
  return (
    <span className={cn("group/tip relative inline-flex align-middle", className)} onPointerEnter={keepInside} onFocus={keepInside}>
      <button
        type="button"
        // Safari gives a button the focus on a tap only when it is asked to.
        tabIndex={0}
        aria-label={label}
        className="relative inline-flex size-5 items-center justify-center rounded-full text-muted-foreground before:absolute before:left-1/2 before:top-1/2 before:size-11 before:-translate-1/2 hover:text-foreground"
      >
        <Info className="size-4" aria-hidden />
      </button>
      <span
        role="tooltip"
        className={cn(
          "absolute top-full z-50 mt-2 hidden w-64 max-w-[70vw] whitespace-normal rounded-md bg-popover px-3 py-2 text-left text-xs/relaxed font-normal text-foreground shadow-lift group-focus-within/tip:block group-hover/tip:block",
          align === "end" ? "right-0" : "left-0",
        )}
      >
        {children}
      </span>
    </span>
  );
}
