"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setUnitCost } from "./actions";

/** Inline unit-cost editor. Empty clears the cost (the variant then counts as "unknown"). */
export function UnitCostInput({ variantId, value, label }: { variantId: string; value: number | null; label: string }) {
  const router = useRouter();
  const initial = value === null ? "" : String(value);
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const dirty = text !== saved;

  function save() {
    if (!dirty || pending) return;
    const costPrice = text === "" ? null : Number(text);
    start(async () => {
      const r = await setUnitCost({ variantId, costPrice });
      if ("error" in r) return void toast.error(r.error);
      setSaved(text);
      router.refresh();
    });
  }

  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Input
        aria-label={`${label} өртөг`}
        inputMode="numeric"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/[^\d]/g, ""))}
        onBlur={save}
        placeholder="—"
        className="h-9 w-32 text-right text-sm"
      />
      <Button type="submit" variant="ghost" size="sm" aria-label="Хадгалах" disabled={!dirty || pending} className={dirty ? "" : "invisible"}>
        <Check />
      </Button>
    </form>
  );
}
