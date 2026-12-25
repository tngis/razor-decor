"use client";

import { Field, Input, Textarea } from "@/features/admin/ui/input";
import { SettingsCard, useSettings } from "@/features/admin/ui/settings-card";
import { saveReservationSettings, saveStoreSettings } from "./actions";
import { reservationSettingsSchema, storeSettingsSchema, type StoreSettings } from "./schemas";

type Saved = { savedAt?: string | null };

export function StoreSettingsForm({ initial, savedAt }: { initial: StoreSettings } & Saved) {
  const { value, set, errors, card } = useSettings(initial, (v) => storeSettingsSchema.safeParse(v), saveStoreSettings);
  const field = (name: keyof StoreSettings) => ({
    id: `store-${name}`,
    name,
    value: value[name],
    "aria-invalid": !!errors[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [name]: e.target.value }),
  });
  return (
    <SettingsCard title="Дэлгүүрийн мэдээлэл" savedAt={savedAt} {...card}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Нэр" htmlFor="store-name" error={errors.name}>
          <Input {...field("name")} maxLength={100} />
        </Field>
        <Field label="Утас" htmlFor="store-phone" error={errors.phone}>
          <Input {...field("phone")} maxLength={60} inputMode="tel" />
        </Field>
        <Field label="Имэйл" htmlFor="store-email" error={errors.email}>
          <Input {...field("email")} type="email" />
        </Field>
        <Field label="Ажлын цаг" htmlFor="store-hours" error={errors.hours}>
          <Input {...field("hours")} maxLength={200} placeholder="Даваа–Баасан 09:00–18:00" />
        </Field>
        <Field label="Хаяг" htmlFor="store-address" error={errors.address} className="sm:col-span-2">
          <Textarea {...field("address")} maxLength={300} rows={2} />
        </Field>
      </div>
    </SettingsCard>
  );
}

export function ReservationSettingsForm({ initial, savedAt }: { initial: { ttl_minutes: number } } & Saved) {
  const { value, set, errors, card } = useSettings(
    { ttl_minutes: String(initial.ttl_minutes) },
    (v) => reservationSettingsSchema.safeParse({ ttl_minutes: Number(v.ttl_minutes) }),
    saveReservationSettings,
  );
  return (
    <SettingsCard title="Нөөц барих хугацаа" savedAt={savedAt} {...card}>
      <p className="text-xs text-muted-foreground">
        Захиалга үүсэхэд бараа төлбөр хүлээгдэх хугацаанд нөөцлөгдөнө. Энэ хугацаанд төлөгдөөгүй бол нөөц чөлөөлөгдөнө. Зөвхөн шинэ захиалгад хамаарна.
      </p>
      <Field label="Хугацаа (минут)" htmlFor="ttl" hint="5–1440 минут" error={errors.ttl_minutes} className="sm:max-w-60">
        <Input
          id="ttl"
          name="ttl_minutes"
          inputMode="numeric"
          value={value.ttl_minutes}
          aria-invalid={!!errors.ttl_minutes}
          onChange={(e) => set({ ttl_minutes: e.target.value.replace(/\D/g, "") })}
        />
      </Field>
    </SettingsCard>
  );
}
