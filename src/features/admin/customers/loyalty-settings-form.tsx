"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { updateLoyaltySettings } from "./actions";

export function LoyaltySettingsForm({ earnRate, pointValue }: { earnRate: number; pointValue: number }) {
  const [pending, start] = useTransition();
  const [earnPercent, setEarnPercent] = useState(String(Math.round(earnRate * 10_000) / 100));
  const [value, setValue] = useState(String(pointValue));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateLoyaltySettings({ earnPercent, pointValue: value });
          if ("error" in r) toast.error(r.error);
          else toast.success("Тохиргоо хадгалагдлаа");
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Оноо цуглуулах хувь (%)" htmlFor="earnPercent" hint="Төлөгдсөн барааны дүнгээс (хүргэлтгүй)">
          <Input id="earnPercent" inputMode="decimal" value={earnPercent} onChange={(e) => setEarnPercent(e.target.value)} required />
        </Field>
        <Field label="1 онооны үнэ (₮)" htmlFor="pointValue" hint="Анхааруулга: checkout одоогоор 1 оноо = ₮1 гэж тооцдог">
          <Input id="pointValue" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} required />
        </Field>
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Хадгалж байна…" : "Хадгалах"}
      </Button>
    </form>
  );
}
