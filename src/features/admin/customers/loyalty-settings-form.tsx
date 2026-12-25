"use client";

import Link from "next/link";
import { Field, Input } from "@/features/admin/ui/input";
import { SettingsCard, useSettings } from "@/features/admin/ui/settings-card";
import { formatMNT } from "@/lib/format";
import { updateLoyaltySettings } from "./actions";
import { formatPoints } from "./labels";
import { loyaltySettingsSchema } from "./loyalty-schema";

const EXAMPLE = 100_000;

export function LoyaltySettingsForm({ earnRate, pointValue, savedAt }: { earnRate: number; pointValue: number; savedAt: string | null }) {
  const { value, set, errors, card } = useSettings(
    { earnPercent: String(Math.round(earnRate * 10_000) / 100), pointValue: String(pointValue) },
    (v) => {
      const parsed = loyaltySettingsSchema.safeParse(v);
      // The action reads what was typed by the same rules.
      return parsed.success ? { ...parsed, data: v } : parsed;
    },
    updateLoyaltySettings,
  );
  const parsed = loyaltySettingsSchema.shape.earnPercent.safeParse(value.earnPercent);
  return (
    <SettingsCard title="Тохиргоо" savedAt={savedAt} {...card}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Оноо цуглуулах хувь (%)"
          htmlFor="loyalty-earn"
          error={errors.earnPercent}
          hint={`Төлөгдсөн барааны дүнгээс, хүргэлт ороогүй.${parsed.success ? ` ${formatMNT(EXAMPLE)} бараа → ${formatPoints(Math.floor((EXAMPLE * parsed.data) / 100))} оноо.` : ""}`}
        >
          <Input
            id="loyalty-earn"
            name="earnPercent"
            inputMode="decimal"
            maxLength={5}
            value={value.earnPercent}
            aria-invalid={!!errors.earnPercent}
            onChange={(e) => set({ earnPercent: e.target.value.replace(/[^\d.,]/g, "") })}
          />
        </Field>
        <Field label="1 онооны үнэ (₮)" htmlFor="loyalty-value" error={errors.pointValue} hint="Анхааруулга: захиалга өгөхөд одоогоор 1 оноог 1₮ гэж тооцдог.">
          <Input
            id="loyalty-value"
            name="pointValue"
            inputMode="numeric"
            maxLength={4}
            value={value.pointValue}
            aria-invalid={!!errors.pointValue}
            onChange={(e) => set({ pointValue: e.target.value.replace(/\D/g, "") })}
          />
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">
        Нэг хүний оноог{" "}
        <Link href="/admin/customers" className="text-foreground underline underline-offset-4">
          Харилцагч
        </Link>{" "}
        хэсэгт түүний хуудаснаас засна.
      </p>
    </SettingsCard>
  );
}
