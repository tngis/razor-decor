"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { useRef } from "react";
import { VisibleArea } from "@/components/ui/visible-area";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

const OVERLAY = "fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in";
const CLOSE = "flex shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent";

/**
 * Gives the focus back when a dialog closes. Radix returns it only to a
 * `DialogTrigger`, while most of ours open from a state. One opened from a menu
 * goes back to the menu's button: the item itself is gone by then.
 */
function useReturnFocus() {
  const origin = useRef<HTMLElement | null>(null);
  return {
    // The first time it comes in. Radix's onOpenAutoFocus stays silent when a field has `autoFocus`.
    onFocus(e: React.FocusEvent<HTMLElement>) {
      const from = e.relatedTarget as HTMLElement | null;
      if (origin.current || !from || e.currentTarget.contains(from)) return;
      const button = from.closest("[role=menu]")?.getAttribute("aria-labelledby");
      origin.current = button ? document.getElementById(button) : from;
    },
    onCloseAutoFocus(event: Event) {
      // In development React undoes and redoes every effect once: the dialog is still open then.
      if ((event.target as HTMLElement).isConnected) return event.preventDefault();
      const to = origin.current;
      origin.current = null;
      if (!to?.isConnected) return;
      event.preventDefault();
      to.focus({ preventScroll: true });
    },
  };
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof D.Title>) {
  return <D.Title className={cn("text-lg font-semibold", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: React.ComponentProps<typeof D.Description>) {
  return <D.Description className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

type PanelProps = Omit<React.ComponentProps<typeof D.Content>, "title"> & {
  title: string;
  /** Said under the title. Without it the dialog has no description, and Radix is told so. */
  description?: React.ReactNode;
  /** Stays in view under the scrolling content: the buttons of a long form. */
  footer?: React.ReactNode;
  /** The close button is hidden while a question must be answered or work runs. */
  closable?: boolean;
};

/**
 * A centred dialog from `sm` up and a bottom sheet with a grab handle on a
 * phone, where a thumb reaches it. Only the content scrolls, so the title and
 * the buttons are always in view, also above the keyboard (VisibleArea).
 */
export function DialogContent({ title, description, footer, closable = true, className, children, ...props }: PanelProps) {
  const returnFocus = useReturnFocus();
  return (
    <D.Portal>
      <D.Overlay className={OVERLAY} />
      <D.Content
        className={cn(
          "fixed z-50 flex flex-col gap-4 overflow-hidden bg-card shadow-lg outline-none",
          "max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[85dvh] max-sm:rounded-t-3xl max-sm:pb-[max(env(safe-area-inset-bottom),1.5rem)] max-sm:pt-3 max-sm:in-data-keyboard:bottom-[var(--vv-bottom)] max-sm:in-data-keyboard:max-h-[calc(var(--vv-height)-0.5rem)]",
          "max-sm:data-[state=closed]:animate-tray-out max-sm:data-[state=open]:animate-tray-in",
          "sm:left-1/2 sm:top-1/2 sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-1/2 sm:rounded-2xl sm:py-6",
          "sm:data-[state=closed]:animate-dialog-out sm:data-[state=open]:animate-dialog-in",
          className,
        )}
        {...(description ? {} : { "aria-describedby": undefined })}
        {...returnFocus}
        {...props}
      >
        <VisibleArea />
        <div className="flex shrink-0 flex-col gap-1.5 px-6">
          <div aria-hidden className="mx-auto mb-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/40 sm:hidden" />
          <DialogTitle className={cn(closable && "sm:pr-8")}>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-1">{children}</div>
        {footer ? <div className="flex shrink-0 flex-wrap justify-end gap-2 px-6">{footer}</div> : null}
        {closable ? (
          <D.Close aria-label="Хаах" className={cn(CLOSE, "absolute right-3 top-3 size-8 max-sm:hidden")}>
            <X className="size-4" />
          </D.Close>
        ) : null}
      </D.Content>
    </D.Portal>
  );
}

/**
 * A panel along the side: the phone menu (left) and long forms (right).
 * `heading` replaces the title on screen; the title stays its accessible name.
 */
export function DrawerContent({
  side = "right",
  title,
  heading,
  description,
  footer,
  className,
  bodyClassName,
  children,
  ...props
}: Omit<PanelProps, "closable"> & { side?: "left" | "right"; heading?: React.ReactNode; bodyClassName?: string }) {
  const returnFocus = useReturnFocus();
  return (
    <D.Portal>
      <D.Overlay className={OVERLAY} />
      <D.Content
        className={cn(
          "fixed inset-y-0 z-50 flex h-full w-full flex-col overflow-hidden bg-card shadow-lg outline-none in-data-keyboard:h-[calc(100%-var(--vv-bottom))]",
          side === "right"
            ? "right-0 max-w-none data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in sm:max-w-xl"
            : "left-0 max-w-sm data-[state=closed]:animate-drawer-left-out data-[state=open]:animate-drawer-left-in",
          className,
        )}
        {...(description ? {} : { "aria-describedby": undefined })}
        {...returnFocus}
        {...props}
      >
        <VisibleArea />
        <div className="flex shrink-0 items-start justify-between gap-4 p-6 pb-4">
          {heading ? (
            <>
              <DialogTitle className="sr-only">{title}</DialogTitle>
              {heading}
            </>
          ) : (
            <div className="min-w-0 space-y-1.5">
              <DialogTitle>{title}</DialogTitle>
              {description ? <DialogDescription>{description}</DialogDescription> : null}
            </div>
          )}
          <D.Close aria-label="Хаах" className={cn(CLOSE, "-my-2 -mr-3 size-11 md:size-9")}>
            <X className="size-5 md:size-4" />
          </D.Close>
        </div>
        <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6", bodyClassName)}>{children}</div>
        {footer ? (
          <div className="flex shrink-0 justify-end gap-2 bg-muted/40 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">{footer}</div>
        ) : null}
      </D.Content>
    </D.Portal>
  );
}
