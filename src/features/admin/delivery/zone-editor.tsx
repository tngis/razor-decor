"use client";

import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { saveShippingSettings } from "@/features/admin/content/actions";
import { Button } from "@/features/admin/ui/button";
import { Checkbox } from "@/features/admin/ui/checkbox";
import { Field, FieldError, Input } from "@/features/admin/ui/input";
import { Select } from "@/features/admin/ui/select";
import { SettingsCard, useSettings } from "@/features/admin/ui/settings-card";
import { shippingSettingsSchema, type ShippingSettings, type ShippingZone } from "@/lib/geo/zone";
import { cn } from "@/lib/utils";
import { DISTRICTS, UNIT_TOTAL, readAssignments, unitKey, writeAssignments, type District } from "./zone-model";

const NEXT_CODES = [..."DEFGHIJKLMNOPQSTUVWYZ"];

/**
 * Delivery zones: the price of each and which хороо it covers. Addresses
 * outside the capital fall into the remote zone by themselves (lib/geo/zone).
 */
export function ZoneEditor({ initial, savedAt }: { initial: ShippingSettings; savedAt?: string | null }) {
  const { value, set, errors, card } = useSettings<ShippingSettings, ShippingSettings>(
    () => ({ ...initial, zones: writeAssignments(initial.zones, readAssignments(initial.zones)) }),
    (v) => shippingSettingsSchema.safeParse(v),
    saveShippingSettings,
  );
  const { zones, pickup } = value;
  const assignments = useMemo(() => readAssignments(zones), [zones]);
  const [open, setOpen] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState<{ zone: string; district: string; units: string[] } | null>(null);

  // Only хороо that no zone has: taking one from another zone is what the bar at the bottom is for.
  const free: District[] = DISTRICTS.map((d) => ({ ...d, khoroos: d.khoroos.filter((k) => !assignments.has(unitKey(d.code, k))) })).filter((d) => d.khoroos.length);

  const patch = (code: string, change: Partial<ShippingZone>) => set({ zones: zones.map((z) => (z.code === code ? { ...z, ...change } : z)) });

  function assign(units: string[], to: string | null) {
    const next = new Map(assignments);
    for (const u of units) {
      if (to) next.set(u, to);
      else next.delete(u);
    }
    set({ zones: writeAssignments(zones, next) });
  }

  function show(code: string) {
    setOpen(code);
    setAdding(null);
  }

  function move(to: ShippingZone | null) {
    assign(selected, to?.code ?? null);
    toast.success(to ? `${selected.length} хороо «${to.name || to.code}» рүү шилжлээ.` : `${selected.length} хорооны оноолтыг хаслаа.`);
    setSelected([]);
    if (to) show(to.code);
  }

  function addZone() {
    const code = NEXT_CODES.find((c) => !zones.some((z) => z.code === c));
    if (!code) return;
    set({ zones: [...zones, { code, name: `${code} бүс`, fee: 0, deliverable: true, remote: false, areas: [] }] });
    show(code);
  }

  function removeZone(zone: ShippingZone) {
    if (zone.areas.length) return void toast.error("Эхлээд бүсийн хороодыг өөр бүс рүү шилжүүлнэ үү.");
    set({ zones: zones.filter((z) => z.code !== zone.code) });
  }

  const toggle = (unit: string) => setSelected((s) => (s.includes(unit) ? s.filter((u) => u !== unit) : [...s, unit]));

  return (
    <SettingsCard title="Хүргэлтийн бүс ба төлбөр" savedAt={savedAt} {...card}>
      <p className="text-xs text-muted-foreground">
        {assignments.size} хороо оноогдсон · {UNIT_TOTAL - assignments.size} хороо оноогдоогүй
      </p>

      <ul className="space-y-2">
        {zones.map((z, i) => {
          const districts = DISTRICTS.map((d) => ({ ...d, mine: d.khoroos.filter((k) => assignments.get(unitKey(d.code, k)) === z.code) })).filter((d) => d.mine.length);
          const count = districts.reduce((n, d) => n + d.mine.length, 0);
          const expanded = open === z.code;
          const error = errors[`zones.${i}.name`] ?? errors[`zones.${i}.fee`];
          return (
            <li key={z.code} className="rounded-lg bg-muted/40 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {/* Written onto every order, so it is shown and never edited. */}
                <span className="field-edge flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium">{z.code.slice(0, 3)}</span>
                <Input
                  name={`zones.${i}.name`}
                  aria-label={`${z.code} бүсийн нэр`}
                  aria-invalid={!!errors[`zones.${i}.name`]}
                  className="min-w-32 flex-1"
                  value={z.name}
                  maxLength={60}
                  onChange={(e) => patch(z.code, { name: e.target.value })}
                />
                <div className="relative w-28 shrink-0">
                  <Input
                    name={`zones.${i}.fee`}
                    inputMode="numeric"
                    aria-label={`${z.code} бүсийн хүргэлтийн төлбөр`}
                    aria-invalid={!!errors[`zones.${i}.fee`]}
                    className="pr-7 text-right tabular-nums"
                    disabled={!z.deliverable}
                    value={z.fee}
                    maxLength={8}
                    onChange={(e) => patch(z.code, { fee: Number(e.target.value.replace(/\D/g, "")) })}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">₮</span>
                </div>
              </div>
              <FieldError>{error}</FieldError>

              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`zone-${z.code}`}
                onClick={() => show(expanded ? "" : z.code)}
                className="flex min-h-9 w-full items-center justify-between gap-2 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="truncate">
                  {!z.deliverable ? "Хүргэлт хийхгүй · " : z.remote ? "Орон нутаг · " : ""}
                  {count
                    ? `${count} хороо · ${districts
                        .slice(0, 3)
                        .map((d) => `${d.name} ${d.mine.length}`)
                        .join(", ")}${districts.length > 3 ? ` +${districts.length - 3}` : ""}`
                    : "Хороо оноогоогүй"}
                </span>
                <span className="sr-only">{z.name}</span>
                <ChevronDown className={cn("size-4 shrink-0 transition-transform", expanded && "rotate-180")} aria-hidden />
              </button>

              {expanded ? (
                <div id={`zone-${z.code}`} className="space-y-4 pb-3 pt-1">
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                    <label className="flex cursor-pointer items-center gap-2 py-1">
                      <Checkbox checked={z.deliverable} onChange={(e) => patch(z.code, { deliverable: e.target.checked })} />
                      Хүргэлт хийнэ
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 py-1">
                      <Checkbox checked={z.remote} onChange={(e) => patch(z.code, { remote: e.target.checked })} />
                      Орон нутаг (унаанд тавина, «Унаа явах газар» асууна)
                    </label>
                  </div>

                  {districts.map((d) => (
                    <div key={d.code} className="space-y-1.5">
                      <p className="text-xs font-medium">
                        {d.name} · {d.mine.length} хороо
                      </p>
                      <Khoroos district={d} khoroos={d.mine} selected={selected} onToggle={toggle} />
                    </div>
                  ))}

                  {z.remote && !count ? (
                    <p className="text-xs text-muted-foreground">Улаанбаатараас гадуурх бүх хаяг энэ бүсээр тооцогдоно. Хороо оноох шаардлагагүй.</p>
                  ) : null}

                  {adding?.zone === z.code ? (
                    <AddPanel
                      zone={z}
                      free={free}
                      district={adding.district}
                      units={adding.units}
                      onChange={(district, units) => setAdding({ zone: z.code, district, units })}
                      onClose={() => setAdding(null)}
                      onAdd={() => {
                        assign(adding.units, z.code);
                        setAdding(null);
                      }}
                    />
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {free.length ? (
                        <Button type="button" size="sm" variant="ghost" onClick={() => setAdding({ zone: z.code, district: free[0].code, units: [] })}>
                          <Plus aria-hidden /> Оноогдоогүй хороо нэмэх
                        </Button>
                      ) : null}
                      {zones.length > 1 ? (
                        <Button type="button" size="sm" variant="ghost" className="text-danger" onClick={() => removeZone(z)}>
                          <Trash2 aria-hidden /> Бүс устгах
                        </Button>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {zones.length < 12 ? (
        <Button type="button" size="sm" variant="secondary" onClick={addZone}>
          <Plus aria-hidden /> Бүс нэмэх
        </Button>
      ) : null}

      <div className="space-y-4 rounded-lg bg-muted/40 p-4">
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium">
          <Checkbox checked={pickup.enabled} onChange={(e) => set({ pickup: { ...pickup, enabled: e.target.checked } })} />
          Очиж авах боломжтой
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Нэр" htmlFor="pickup-label" error={errors["pickup.label"]}>
            <Input
              id="pickup-label"
              name="pickup.label"
              value={pickup.label}
              maxLength={80}
              aria-invalid={!!errors["pickup.label"]}
              onChange={(e) => set({ pickup: { ...pickup, label: e.target.value } })}
            />
          </Field>
          <Field label="Тайлбар" htmlFor="pickup-note">
            <Input id="pickup-note" value={pickup.note} maxLength={300} onChange={(e) => set({ pickup: { ...pickup, note: e.target.value } })} />
          </Field>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Дугуй доторх үсэг бол бүсийн код. Захиалга дээр хадгалагддаг тул засагдахгүй, харин нэр, төлбөрийг хэзээ ч өөрчилж болно. Хороогоо оноовол бүс нь хаягаас автоматаар
        тодорхойлогдоно. Хороог нэг бүсээс нөгөө рүү зөөхдөө дээр нь дараад доод самбараас зорих бүсээ сонгоно.
      </p>

      {selected.length ? (
        <MoveBar
          count={selected.length}
          from={[...new Set(selected.map((u) => assignments.get(u)))]}
          zones={zones}
          onMove={move}
          onClear={() => setSelected([])}
        />
      ) : null}
    </SettingsCard>
  );
}

/** The numbers of one district's хороо; under its name the number alone says which one. */
function Khoroos({ district, khoroos, selected, onToggle }: { district: District; khoroos: number[]; selected: string[]; onToggle: (unit: string) => void }) {
  return (
    <div role="group" aria-label={`${district.name}, хороо`} className="flex flex-wrap gap-1.5">
      {khoroos.map((k) => {
        const unit = unitKey(district.code, k);
        const on = selected.includes(unit);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            aria-label={`${district.name}, ${k}-р хороо`}
            onClick={() => onToggle(unit)}
            className={cn(
              "inline-flex min-h-10 min-w-10 items-center justify-center rounded-md px-2.5 text-sm font-medium tabular-nums transition-colors",
              on ? "bg-foreground text-background" : "bg-secondary hover:bg-accent",
            )}
          >
            {k}
          </button>
        );
      })}
    </div>
  );
}

function AddPanel({
  zone,
  free,
  district,
  units,
  onChange,
  onClose,
  onAdd,
}: {
  zone: ShippingZone;
  free: District[];
  district: string;
  units: string[];
  onChange: (district: string, units: string[]) => void;
  onClose: () => void;
  onAdd: () => void;
}) {
  const current = free.find((d) => d.code === district) ?? free[0];
  return (
    <div className="field-edge space-y-3 rounded-md bg-accent/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">«{zone.name || zone.code}» бүсэд оноогдоогүй хороо нэмэх</p>
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Хороо нэмэхийг болих" onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      <Field label="1. Дүүрэг" htmlFor="add-district">
        <Select
          id="add-district"
          className="sm:w-72"
          value={current.code}
          onValueChange={(code) => onChange(code, [])}
          options={free.map((d) => ({ value: d.code, label: `${d.name} (${d.khoroos.length})` }))}
        />
      </Field>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">2. Нэмэх хороогоо сонгоно уу</p>
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange(current.code, current.khoroos.map((k) => unitKey(current.code, k)))}>
            Бүгдийг сонгох
          </Button>
        </div>
        <Khoroos
          district={current}
          khoroos={current.khoroos}
          selected={units}
          onToggle={(u) => onChange(current.code, units.includes(u) ? units.filter((x) => x !== u) : [...units, u])}
        />
      </div>
      <Button type="button" size="sm" disabled={!units.length} onClick={onAdd}>
        {units.length ? `${units.length} хороо нэмэх` : "Нэмэх"}
      </Button>
    </div>
  );
}

/** Where the хороо that were pressed should go: one press on a zone's letter. */
function MoveBar({
  count,
  from,
  zones,
  onMove,
  onClear,
}: {
  count: number;
  from: (string | undefined)[];
  zones: ShippingZone[];
  onMove: (to: ShippingZone | null) => void;
  onClear: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-xl bg-popover px-4 py-3 shadow-lift">
        <p role="status" className="text-xs">
          <span className="font-semibold tabular-nums">{count}</span> хороо <span className="text-muted-foreground">({from.join(", ")} бүсээс)</span> сонгогдлоо. Аль бүс рүү
          шилжүүлэх вэ?
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {zones.map((z) => (
            <button
              key={z.code}
              type="button"
              disabled={from.length === 1 && from[0] === z.code}
              title={z.name}
              aria-label={`${z.name} руу шилжүүлэх`}
              onClick={() => onMove(z)}
              className="size-10 shrink-0 rounded-md bg-secondary text-sm font-semibold transition-colors hover:bg-accent disabled:opacity-45 disabled:hover:bg-secondary"
            >
              {z.code}
            </button>
          ))}
        </div>
        <div className="flex items-center">
          <Button type="button" size="sm" variant="ghost" onClick={() => onMove(null)}>
            Бүсээс хасах
          </Button>
          <Button type="button" size="icon" variant="ghost" aria-label="Сонголтыг цуцлах" onClick={onClear}>
            <X aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
