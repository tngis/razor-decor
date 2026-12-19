"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { cn } from "@/lib/utils";

export const Sheet = D.Root;
export const SheetTrigger = D.Trigger;
export const SheetClose = D.Close;

const sides = {
  right: "inset-y-0 right-0 h-full w-full max-w-md border-l data-[state=open]:animate-in",
  left: "inset-y-0 left-0 h-full w-full max-w-sm border-r",
  bottom: "inset-x-0 bottom-0 max-h-[88vh] rounded-t-lg border-t",
  center:
    "left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border max-h-[90vh]",
};

export function SheetContent({
  side = "right",
  title,
  description,
  className,
  children,
}: {
  side?: keyof typeof sides;
  title: string;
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
        <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
          <D.Title className="font-display text-xl font-semibold">{title}</D.Title>
          <D.Close aria-label="Хаах" className="-mr-2 flex size-11 items-center justify-center rounded hover:bg-muted">
            <X className="size-5" />
          </D.Close>
        </div>
        {description ? (
          <D.Description className="sr-only">{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
