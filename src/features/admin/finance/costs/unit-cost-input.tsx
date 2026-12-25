"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Input } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { cn } from "@/lib/utils";
import { setUnitCost } from "./actions";

/** What one piece costs to make, saved on leaving the field or on Enter. Empty means «not known». */
export function UnitCostInput({ variantId, value, label, className }: { variantId: string; value: number | null; label: string; className?: string }) {
  const router = useRouter();
  const [text, setText] = useState(value === null ? "" : String(value));
  const [saved, setSaved] = useState(text);
  const [pending, start] = useTransition();

  function save() {
    if (text === saved || pending) return;
    start(async () => {
      const r = await setUnitCost({ variantId, costPrice: text === "" ? null : Number(text) }).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      setSaved(text);
      toast.success(text === "" ? "Өртөг арилгалаа." : "Өртөг хадгалагдлаа.");
      router.refresh();
    });
  }

  return (
    <span className={cn("relative block", className)}>
      <Input
        aria-label={`${label}: өртөг`}
        aria-busy={pending}
        inputMode="numeric"
        maxLength={10}
        placeholder="Өртөггүй"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setText(saved);
        }}
        className="h-11 pr-8 text-right tabular-nums md:h-9"
      />
      <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : "₮"}
      </span>
    </span>
  );
}
