"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** The first three lines of a text, and a button for the rest when there is more. */
export function LongText({ className, children }: { className?: string; children: string }) {
  const text = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  // Not while all of it is shown: nothing is cut then, and the button that folds it would go.
  useEffect(() => {
    const el = text.current;
    if (!el || open) return;
    const watch = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1));
    watch.observe(el);
    return () => watch.disconnect();
  }, [open]);
  return (
    <div className={cn("text-sm text-muted-foreground", className)}>
      <p ref={text} className={cn("whitespace-pre-line wrap-anywhere", !open && "line-clamp-3")}>
        {children}
      </p>
      {cut ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-9 text-foreground underline underline-offset-4">
          {open ? "Хураах" : "Бүгдийг харах"}
        </button>
      ) : null}
    </div>
  );
}
