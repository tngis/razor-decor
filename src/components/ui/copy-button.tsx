"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Copies `value`; the icon turns into a tick for a moment. The tap area is 44px whatever the icon size. */
export function CopyButton({ value, label, className }: { value: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard?.writeText(value).then(
          () => setCopied(true),
          // Blocked by the browser: the value is on screen and can be selected.
          () => undefined,
        )
      }
      aria-label={copied ? "Хуулагдлаа" : `${label} хуулах`}
      className={cn("relative inline-flex align-middle text-muted-foreground before:absolute before:left-1/2 before:top-1/2 before:size-11 before:-translate-1/2 hover:text-foreground", className)}
    >
      {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
    </button>
  );
}
