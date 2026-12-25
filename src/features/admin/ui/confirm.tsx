"use client";

import { useCallback, useId, useRef, useState } from "react";
import { Button } from "./button";
import { Dialog, DialogContent } from "./dialog";
import { Input } from "./input";

export type ConfirmOptions = {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red button: deleting, cancelling, anything that is not easily undone. */
  destructive?: boolean;
  /** Typed by hand before the button works, for what cannot be undone at all. */
  confirmText?: string;
};

/**
 * Ask before doing, in the admin's own dialog instead of the browser's
 * `confirm()` (which some phones let people silence for good).
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm({ title: "Устгах уу?", destructive: true }))) return;
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, React.ReactNode] {
  const [open, setOpen] = useState(false);
  // Kept while the dialog fades out, so its text does not vanish first.
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [typed, setTyped] = useState("");
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const typedId = useId();

  const confirm = useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setTyped("");
    setOptions(next);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  function settle(ok: boolean) {
    setOpen(false);
    resolver.current?.(ok);
    resolver.current = null;
  }

  const ready = !options?.confirmText || typed.trim() === options.confirmText;

  const dialog = (
    <Dialog open={open} onOpenChange={(o) => !o && settle(false)}>
      {options ? (
        <DialogContent
          // Read out at once on opening: this one waits for an answer.
          role="alertdialog"
          title={options.title}
          description={options.description}
          closable={false}
          className="sm:max-w-sm"
          footer={
            <>
              <Button type="button" variant="secondary" className="max-sm:h-11 max-sm:flex-1" onClick={() => settle(false)}>
                {options.cancelLabel ?? "Болих"}
              </Button>
              <Button
                type="button"
                variant={options.destructive ? "danger" : "primary"}
                className="max-sm:h-11 max-sm:flex-1"
                disabled={!ready}
                onClick={() => settle(true)}
              >
                {options.confirmLabel ?? "Тийм"}
              </Button>
            </>
          }
        >
          {options.confirmText ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (ready) settle(true);
              }}
            >
              <label htmlFor={typedId} className="text-sm">
                Баталгаажуулахын тулд <strong>{options.confirmText}</strong> гэж бичнэ үү.
              </label>
              <Input id={typedId} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </form>
          ) : null}
        </DialogContent>
      ) : null}
    </Dialog>
  );

  return [confirm, dialog];
}
