"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { saveReservationSettings, saveStoreSettings } from "./actions";
import {
  reservationSettingsSchema,
  storeSettingsSchema,
  type StoreSettings,
} from "./schemas";

type Result = { ok: true } | { error: string };

function useSave() {
  const [pending, start] = useTransition();
  const run = <T,>(schema: z.ZodType<T>, value: unknown, action: (v: T) => Promise<Result>, onOk?: () => void) => {
    const parsed = schema.safeParse(value);
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Буруу утга");
    start(async () => {
      const r = await action(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Хадгаллаа");
      onOk?.();
    });
  };
  return [pending, run] as const;
}

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function StoreSettingsForm({ initial }: { initial: StoreSettings }) {
  const [v, setV] = useState(initial);
  const [pending, run] = useSave();
  const set = (k: keyof StoreSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Card title="Дэлгүүрийн мэдээлэл" description="Холбоо барих мэдээлэл, ажлын цаг.">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(storeSettingsSchema, v, saveStoreSettings);
        }}
      >
        <Field label="Нэр" htmlFor="store-name"><Input id="store-name" value={v.name} onChange={set("name")} maxLength={100} required /></Field>
        <Field label="Утас" htmlFor="store-phone"><Input id="store-phone" value={v.phone} onChange={set("phone")} maxLength={60} inputMode="tel" /></Field>
        <Field label="Имэйл" htmlFor="store-email"><Input id="store-email" type="email" value={v.email} onChange={set("email")} /></Field>
        <Field label="Ажлын цаг" htmlFor="store-hours"><Input id="store-hours" value={v.hours} onChange={set("hours")} maxLength={200} placeholder="Даваа–Баасан 09:00–18:00" /></Field>
        <Field label="Хаяг" htmlFor="store-address" className="sm:col-span-2"><Textarea id="store-address" value={v.address} onChange={set("address")} maxLength={300} rows={2} /></Field>
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Хадгалж байна…" : "Хадгалах"}</Button></div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

export function ReservationSettingsForm({ initial }: { initial: { ttl_minutes: number } }) {
  const [ttl, setTtl] = useState(String(initial.ttl_minutes));
  const [pending, run] = useSave();
  return (
    <Card
      title="Нөөц барих хугацаа"
      description="Захиалга үүсэхэд бараа төлбөр хүлээгдэх хугацаанд нөөцлөгдөнө. Энэ хугацаанд төлөгдөөгүй бол нөөц чөлөөлөгдөнө. Зөвхөн шинэ захиалгад хамаарна."
    >
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(reservationSettingsSchema, { ttl_minutes: ttl.trim() === "" ? NaN : Number(ttl) }, saveReservationSettings);
        }}
      >
        <Field label="Хугацаа (минут)" htmlFor="ttl" hint="5–1440" className="w-48">
          <Input id="ttl" inputMode="numeric" value={ttl} onChange={(e) => setTtl(e.target.value.replace(/[^\d]/g, ""))} />
        </Field>
        <Button type="submit" disabled={pending}>{pending ? "Хадгалж байна…" : "Хадгалах"}</Button>
      </form>
    </Card>
  );
}
