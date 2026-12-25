"use client";

import { CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useConfirm } from "./confirm";
import { Dialog, DrawerContent } from "./dialog";

/**
 * A form that slides in from the side, over the list it belongs to. Closing it
 * with unsaved changes asks first, and a click outside does not lose them.
 */
export function FormDrawer({
  open,
  dirty,
  onClose,
  title,
  description,
  footer,
  wide = false,
  children,
}: {
  open: boolean;
  dirty: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  /** The save button. «Болих» is added before it. */
  footer: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const [confirm, confirmDialog] = useConfirm();
  async function requestClose() {
    if (dirty) {
      const discard = await confirm({
        title: "Өөрчлөлтөө хадгалахгүй гарах уу?",
        description: "Энд хийсэн өөрчлөлт тань хадгалагдахгүй.",
        confirmLabel: "Хадгалахгүй гарах",
        destructive: true,
      });
      if (!discard) return;
    }
    onClose();
  }
  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && void requestClose()}>
        <DrawerContent
          title={title}
          description={description}
          className={wide ? "sm:max-w-3xl" : undefined}
          footer={
            <>
              <Button type="button" variant="ghost" onClick={() => void requestClose()}>
                Болих
              </Button>
              {footer}
            </>
          }
        >
          {children}
        </DrawerContent>
      </Dialog>
      {confirmDialog}
    </>
  );
}

/**
 * What a FormDrawer is open for: one of the list's rows, or nothing for a new
 * one. Give the drawer `key` so that each opening starts afresh, and render it
 * once `key` is set; it stays mounted while it slides away.
 */
export function useDrawer<T>() {
  const [state, setState] = useState<{ key: number; open: boolean; item: T | null }>({ key: 0, open: false, item: null });
  return {
    ...state,
    show: (item: T | null = null) => setState((s) => ({ key: s.key + 1, open: true, item })),
    hide: () => setState((s) => ({ ...s, open: false })),
  };
}

/**
 * The buttons of a long form, always in view at the bottom of the screen. An
 * error takes the place of the hint, right next to the button that was pressed.
 */
export function FormActionBar({
  error,
  hint,
  className,
  children,
}: {
  error?: string | null;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 -mx-4 bg-popover px-4 py-3 shadow-lift max-md:pb-[max(env(safe-area-inset-bottom),0.75rem)] md:bottom-4 md:mx-0 md:rounded-xl md:py-3 md:pl-5 md:pr-3",
        className,
      )}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
        {error ? (
          <p role="alert" className="flex min-w-0 items-start gap-2 text-sm text-danger">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        ) : (
          <p className="min-w-0 truncate text-sm text-muted-foreground max-md:hidden">{hint}</p>
        )}
        <div className="flex shrink-0 gap-2 max-md:[&>*:last-child]:flex-1">{children}</div>
      </div>
    </div>
  );
}

/** Takes the reader to the first field that is wrong, once the messages are on the screen. A drawer is outside `main`: give its form. */
export function focusInvalid(within = "main") {
  requestAnimationFrame(() => {
    // A field may be on the page twice, one for a phone and one for a computer: take the one in view.
    [...document.querySelectorAll<HTMLElement>(`${within} [aria-invalid=true]`)].find((el) => el.offsetParent)?.focus();
  });
}

/** Asks before the tab is closed or reloaded with unsaved changes. */
export function useLeaveWarning(dirty: boolean) {
  const ref = useRef(dirty);
  useEffect(() => {
    ref.current = dirty;
  }, [dirty]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (ref.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
}

/** While a link that was held back is followed after all. */
let agreed = false;

/**
 * Asks before a page with unsaved changes is left: through a link (the menu,
 * the back arrow), or by closing or reloading the tab. Render what it returns.
 * A page may have several, one for each part saved on its own: only one asks.
 */
export function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  useLeaveWarning(dirty);
  useEffect(() => {
    if (!dirty) return;
    // Capturing: this has to come before the link's own handler.
    const onClick = (e: MouseEvent) => {
      if (agreed || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      // Another site: the browser asks by itself. The same page: nothing is lost.
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      e.preventDefault();
      e.stopPropagation();
      void confirm({
        title: "Хадгалаагүй өөрчлөлт байна",
        description: "Гарвал сүүлд хийсэн өөрчлөлт тань хадгалагдахгүй.",
        confirmLabel: "Гарах",
        cancelLabel: "Үлдэх",
        destructive: true,
      }).then((leave) => {
        if (!leave) return;
        // The link's own click, so «back» still goes back in history.
        if (link.isConnected) {
          agreed = true;
          link.click();
          agreed = false;
        } else router.push(url.pathname + url.search + url.hash);
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty, confirm, router]);
  return confirmDialog;
}

/**
 * The mouse wheel and the arrow keys change a focused number field; a price
 * scrolled past must not end up 3₮ cheaper. Mounted once in the admin layout.
 */
export function NumberWheelGuard() {
  useEffect(() => {
    const isNumber = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLInputElement && t.type === "number";
    const onWheel = (e: WheelEvent) => {
      if (isNumber(e.target) && e.target === document.activeElement) e.target.blur();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isNumber(e.target) && (e.key === "ArrowUp" || e.key === "ArrowDown")) e.preventDefault();
    };
    document.addEventListener("wheel", onWheel, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("wheel", onWheel);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);
  return null;
}
