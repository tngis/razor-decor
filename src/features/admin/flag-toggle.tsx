"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { setFeatureFlag } from "./actions";

export function FlagToggle({ flagKey, enabled }: { flagKey: string; enabled: boolean }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useOptimistic(enabled);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={flagKey}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setValue(!value);
          const r = await setFeatureFlag(flagKey, !value);
          if ("error" in r) toast.error(r.error);
        })
      }
      className={`relative h-7 w-12 rounded-full transition-colors ${value ? "bg-foreground" : "bg-border-strong"}`}
    >
      <span className={`absolute top-1 size-5 rounded-full bg-background transition-transform ${value ? "translate-x-6" : "translate-x-1"}`} />
    </button>
  );
}
