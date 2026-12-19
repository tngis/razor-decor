"use client";

import { ArrowDown, ArrowUp, Lock, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatMNT } from "@/lib/format";
import { saveDeliveryMethods, saveReservationSettings, saveStoreSettings } from "./actions";
import {
  PICKUP_CODE,
  deliveryMethodsSchema,
  reservationSettingsSchema,
  storeSettingsSchema,
  type DeliveryMethodInput,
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

type MethodRow = DeliveryMethodInput & { key: string; feeText: string };
let seq = 0;

export function DeliveryMethodsForm({ initial, usage }: { initial: { code: string; label: string; fee: number; eta: string }[]; usage: Record<string, number> }) {
  const toRows = (list: typeof initial): MethodRow[] =>
    list.map((m) => ({ ...m, originalCode: m.code, key: `m${seq++}`, feeText: String(m.fee) }));
  const [rows, setRows] = useState<MethodRow[]>(() => toRows(initial));
  const [pending, run] = useSave();

  const patch = (key: string, p: Partial<MethodRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const move = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const locked = (r: MethodRow) => r.originalCode !== null && (r.originalCode === PICKUP_CODE || (usage[r.originalCode] ?? 0) > 0);

  return (
    <Card
      title="Хүргэлтийн аргууд"
      description="Checkout дээр энэ дарааллаар харагдана. Төлбөрийг захиалга үүсэх үед энэ жагсаалтаас тооцно. Захиалгад ашигласан кодыг өөрчлөх боломжгүй."
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const payload = rows.map((r) => ({ originalCode: r.originalCode, code: r.code, label: r.label, eta: r.eta, fee: r.feeText.trim() === "" ? NaN : Number(r.feeText) }));
          run(deliveryMethodsSchema, payload, saveDeliveryMethods, () =>
            setRows((rs) => rs.map((r) => ({ ...r, code: r.code.trim(), originalCode: r.code.trim() }))),
          );
        }}
      >
        <div className="hidden gap-3 px-1 text-xs font-semibold text-muted-foreground md:grid md:grid-cols-[150px_minmax(0,1fr)_120px_140px_auto]">
          <span>Код</span><span>Нэр</span><span>Төлбөр (₮)</span><span>Хугацаа</span><span />
        </div>
        {rows.map((r, i) => {
          const isLocked = locked(r);
          const used = r.originalCode ? usage[r.originalCode] ?? 0 : 0;
          return (
            <div key={r.key} className="grid gap-3 rounded border p-3 md:grid-cols-[150px_minmax(0,1fr)_120px_140px_auto] md:items-center md:border-0 md:p-1">
              <div className="relative">
                <Input
                  aria-label="Код"
                  value={r.code}
                  onChange={(e) => patch(r.key, { code: e.target.value.toLowerCase() })}
                  readOnly={isLocked}
                  title={isLocked ? (used ? `${used} захиалгад ашигласан` : "Checkout-д тусгай утгатай код") : undefined}
                  className={isLocked ? "bg-muted pr-8 font-mono text-sm" : "font-mono text-sm"}
                  placeholder="ub_express"
                  maxLength={40}
                />
                {isLocked ? <Lock className="absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /> : null}
              </div>
              <Input aria-label="Нэр" value={r.label} onChange={(e) => patch(r.key, { label: e.target.value })} maxLength={80} placeholder="Улаанбаатар хот дотор" />
              <Input
                aria-label="Төлбөр"
                inputMode="numeric"
                value={r.feeText}
                onChange={(e) => patch(r.key, { feeText: e.target.value.replace(/[^\d]/g, "") })}
                title={r.feeText ? formatMNT(Number(r.feeText)) : undefined}
              />
              <Input aria-label="Хугацаа" value={r.eta} onChange={(e) => patch(r.key, { eta: e.target.value })} maxLength={60} placeholder="1–2 хоног" />
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" aria-label="Дээш" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button type="button" variant="ghost" size="sm" aria-label="Доош" disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Устгах"
                  onClick={() => {
                    const msg = used
                      ? `“${r.originalCode}” ${used} захиалгад ашиглагдсан. Хуучин захиалгууд хэвээр үлдэнэ, харин шинэ захиалгад сонгогдохгүй. Устгах уу?`
                      : "Энэ хүргэлтийн аргыг устгах уу?";
                    if (confirm(msg)) setRows((rs) => rs.filter((x) => x.key !== r.key));
                  }}
                >
                  <Trash2 className="text-danger" />
                </Button>
              </div>
              {used ? <p className="text-xs text-muted-foreground md:col-span-5 md:-mt-2 md:px-1">{used} захиалгад ашигласан</p> : null}
            </div>
          );
        })}
        <div className="flex flex-wrap gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRows((rs) => [...rs, { key: `m${seq++}`, originalCode: null, code: "", label: "", fee: 0, feeText: "0", eta: "" }])}
          >
            <Plus /> Нэмэх
          </Button>
          <Button type="submit" className="ml-auto" disabled={pending}>{pending ? "Хадгалж байна…" : "Хадгалах"}</Button>
        </div>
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
