"use client";

import { DateTimePicker } from "@/features/admin/ui/date-time-picker";
import { Field, Input } from "@/features/admin/ui/input";
import { ubToday } from "@/lib/delivery";
import { periodLength } from "./model";
import type { Studio } from "./use-studio";

/** 1. What it is called and when it runs. */
export function StepBasics({ studio: { draft, errors, patch } }: { studio: Studio }) {
  const length = periodLength(draft.startsAt, draft.endsAt);
  return (
    <div className="max-w-2xl space-y-6">
      <Field label="Нэр" htmlFor="name" hint="Хямдралын хуудас, барааны хуудсанд харагдана." error={errors.name}>
        <Input
          id="name"
          value={draft.name}
          onChange={(e) => patch({ name: e.target.value })}
          maxLength={80}
          placeholder="Жишээ: Шинэ жилийн хямдрал"
          aria-invalid={!!errors.name || undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
      </Field>

      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Эхлэх" htmlFor="startsAt" error={errors.startsAt}>
            <DateTimePicker id="startsAt" label="Эхлэх" value={draft.startsAt} onChange={(startsAt) => patch({ startsAt })} invalid={!!errors.startsAt} />
          </Field>
          <Field label="Дуусах" htmlFor="endsAt" error={errors.endsAt}>
            <DateTimePicker
              id="endsAt"
              label="Дуусах"
              value={draft.endsAt}
              onChange={(endsAt) => patch({ endsAt })}
              defaultTime="23:59"
              min={draft.startsAt.slice(0, 10) || ubToday()}
              invalid={!!errors.endsAt}
            />
          </Field>
        </div>
        <p className="text-pretty text-xs text-muted-foreground">
          {length ? `${length} үргэлжилнэ, Улаанбаатарын цагаар. Эхлэх, дуусахдаа үнэ өөрөө солигдоно.` : "Улаанбаатарын цагаар. Эхлэх, дуусахдаа үнэ өөрөө солигдоно."}
        </p>
      </div>

      <Field
        label="Эрэмбэ"
        htmlFor="priority"
        tip="Нэг бараа хоёр арга хэмжээнд зэрэг орвол аль хямд үнэ нь үйлчилнэ. Үнэ нь тэнцүү бол эрэмбэ өндрийнх нь."
        hint="Ихэнхдээ 0 хэвээр үлдээнэ."
        error={errors.priority}
      >
        <Input
          id="priority"
          type="number"
          inputMode="numeric"
          value={draft.priority}
          onChange={(e) => patch({ priority: e.target.value })}
          className="max-w-32"
          aria-invalid={!!errors.priority || undefined}
          aria-describedby={errors.priority ? "priority-error" : undefined}
        />
      </Field>
    </div>
  );
}
