"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { cn } from "@/lib/utils";
import { VisibleArea } from "./visible-area";

export const Sheet = D.Root;
export const SheetTrigger = D.Trigger;
export const SheetClose = D.Close;

const sides = {
  right: "inset-y-0 right-0 h-full w-full max-w-md border-l data-[state=open]:animate-in",
  left: "inset-y-0 left-0 h-full w-full max-w-sm border-r",
  bottom: "inset-x-0 bottom-0 max-h-[88vh] rounded-t-lg border-t in-data-keyboard:bottom-[var(--vv-bottom)] in-data-keyboard:max-h-[calc(var(--vv-height)-0.5rem)]",
  center:
    "left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border max-h-[90vh] in-data-keyboard:top-[var(--vv-middle)] in-data-keyboard:max-h-[calc(var(--vv-height)-1rem)]",
  /** Bottom sheet on a phone, centred dialog from `sm` up. */
  responsive:
    "inset-x-0 bottom-0 max-h-[88vh] rounded-t-lg border-t max-sm:in-data-keyboard:bottom-[var(--vv-bottom)] max-sm:in-data-keyboard:max-h-[calc(var(--vv-height)-0.5rem)] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border sm:max-h-[90vh]",
};

export function SheetContent({
  side = "right",
  title,
  heading,
  description,
  className,
  children,
}: {
  side?: keyof typeof sides;
  title: string;
  /** Shown instead of `title` in the header (e.g. a logo); `title` stays the accessible name. */
  heading?: React.ReactNode;
  description?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <D.Content
        className={cn("fixed z-50 flex flex-col overflow-hidden bg-background shadow-xl", sides[side], className)}
      >
        <VisibleArea />
        <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
          {heading ? (
            <>
              <D.Title className="sr-only">{title}</D.Title>
              {heading}
            </>
          ) : (
            <D.Title className="font-display text-xl font-semibold">{title}</D.Title>
          )}
          <D.Close aria-label="Хаах" className="-mr-2 flex size-11 items-center justify-center rounded hover:bg-muted">
            <X className="size-5" />
          </D.Close>
        </div>
        {description ? (
          <D.Description className="sr-only">{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
