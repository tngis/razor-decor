"use client";

import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { saveShippingSettings } from "@/features/admin/content/actions";
import { AIMAGS, ULAANBAATAR_CODE } from "@/lib/geo/locations";
import type { ShippingSettings, ShippingZone } from "@/lib/geo/zone";
import { cn } from "@/lib/utils";

/**
 * Хороо-level delivery zones for Улаанбаатар (Vonscent's zone editor).
 * Internally one map unit -> zone keeps a хороо in exactly one zone; on save a
 * fully covered district collapses back to its district code. Areas outside the
 * capital (if any were stored) are kept as they are; addresses outside
 * Улаанбаатар fall into the remote zone automatically.
 */
const UB = AIMAGS.find((a) => a.code === ULAANBAATAR_CODE)!;
const DISTRICTS = UB.children.filter((c) => c.khoroos?.length);
const DISTRICT_BY_CODE = new Map(DISTRICTS.map((d) => [d.code, d]));
const UNIT_TOTAL = DISTRICTS.reduce((s, d) => s + (d.khoroos?.length ?? 0), 0);

type Meta = Omit<ShippingZone, "areas"> & { extraAreas: string[] };

function explode(zones: ShippingZone[]) {
  const assign = new Map<string, string>();
  // District-wide rules first, хороо-specific rules override them.
  for (const z of zones)
    for (const a of z.areas) {
      const d = DISTRICT_BY_CODE.get(a);
      if (d) for (const k of d.khoroos!) assign.set(`${a}:${k}`, z.code);
    }
  for (const z of zones)
    for (const a of z.areas) {
      const [code, k] = a.split(":");
      if (k && DISTRICT_BY_CODE.has(code)) assign.set(a, z.code);
    }
  const metas: Meta[] = zones.map((z) => ({
    code: z.code,
    name: z.name,
    fee: z.fee,
    deliverable: z.deliverable,
    remote: z.remote,
    extraAreas: z.areas.filter((a) => !DISTRICT_BY_CODE.has(a.split(":")[0])),
  }));
  return { metas, assign };
}

function collapse(metas: Meta[], assign: Map<string, string>): ShippingZone[] {
  return metas.map((m) => {
    const areas: string[] = [...m.extraAreas];
    for (const d of DISTRICTS) {
      const mine = d.khoroos!.filter((k) => assign.get(`${d.code}:${k}`) === m.code);
      if (!mine.length) continue;
      if (mine.length === d.khoroos!.length) areas.push(d.code);
      else areas.push(...mine.map((k) => `${d.code}:${k}`));
    }
    return { code: m.code, name: m.name, fee: m.fee, deliverable: m.deliverable, remote: m.remote, areas };
  });
}

const NEXT_CODES = "DEFGHIJKLMNOPQSTUVWYZ".split("");

export function ZoneEditor({ initial }: { initial: ShippingSettings }) {
  const start0 = useMemo(() => explode(initial.zones), [initial.zones]);
  const [metas, setMetas] = useState<Meta[]>(start0.metas);
  const [assign, setAssign] = useState<Map<string, string>>(start0.assign);
  const [pickup, setPickup] = useState(initial.pickup);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<{ zone: string; district: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const touch = () => setDirty(true);
  const patchMeta = (code: string, p: Partial<Meta>) => {
    setMetas((ms) => ms.map((m) => (m.code === code ? { ...m, ...p } : m)));
    touch();
  };
  const unitsOf = (code: string) => [...assign.entries()].filter(([, z]) => z === code).map(([u]) => u);
  const selectedFrom = selected.size ? assign.get([...selected][0]) : undefined;

  function toggleUnit(unit: string) {
    setSelected((s) => {
      const n = new Set(s);
      // A selection stays within one zone, so the move bar can say where from.
      if (n.size && assign.get([...n][0]) !== assign.get(unit)) n.clear();
      if (n.has(unit)) n.delete(unit);
      else n.add(unit);
      return n;
    });
  }

  function moveSelected(to: string | null) {
    setAssign((a) => {
      const n = new Map(a);
      for (const u of selected) {
        if (to) n.set(u, to);
        else n.delete(u);
      }
      return n;
    });
    setSelected(new Set());
    touch();
  }

  function addZone() {
    const used = new Set(metas.map((m) => m.code));
    const code = NEXT_CODES.find((c) => !used.has(c));
    if (!code) return;
    setMetas((ms) => [...ms, { code, name: `${code} бүс`, fee: 0, deliverable: true, remote: false, extraAreas: [] }]);
    setOpen(code);
    touch();
  }

  function removeZone(code: string) {
    if (unitsOf(code).length) return void toast.error("Эхлээд бүсийн хороодыг өөр бүс рүү шилжүүлнэ үү");
    setMetas((ms) => ms.filter((m) => m.code !== code));
    touch();
  }

  function save() {
    start(async () => {
      const r = await saveShippingSettings({ zones: collapse(metas, assign), pickup });
      if ("error" in r) toast.error(r.error);
      else {
        toast.success("Хүргэлтийн бүс хадгалагдлаа");
        setDirty(false);
      }
    });
  }

  const assigned = assign.size;

  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">Хүргэлтийн бүс ба төлбөр</h2>
          <p className="text-sm text-muted-foreground">
            Checkout дээр хаягаас бүс автоматаар тодорхойлогдоно. Улаанбаатараас гадуурх хаяг «орон нутаг» бүсэд унана.
          </p>
        </div>
        <span className="text-sm text-muted-foreground">
          {assigned} хороо оноогдсон · {UNIT_TOTAL - assigned} оноогдоогүй
        </span>
      </div>

      <ul className="flex flex-col gap-2">
        {metas.map((m) => {
          const units = unitsOf(m.code);
          const byDistrict = DISTRICTS.map((d) => ({ d, ks: d.khoroos!.filter((k) => assign.get(`${d.code}:${k}`) === m.code) })).filter((x) => x.ks.length);
          const expanded = open === m.code;
          return (
            <li key={m.code} className="rounded border">
              <div className="flex flex-wrap items-center gap-2 p-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background">{m.code}</span>
                <Input aria-label="Бүсийн нэр" className="h-9 min-w-40 flex-1 text-sm" value={m.name} onChange={(e) => patchMeta(m.code, { name: e.target.value })} />
                <div className="flex items-center gap-1">
                  <Input
                    aria-label="Хүргэлтийн төлбөр"
                    type="number"
                    min={0}
                    step={500}
                    className="h-9 w-28 text-sm"
                    disabled={!m.deliverable}
                    value={m.fee}
                    onChange={(e) => patchMeta(m.code, { fee: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                  />
                  <span className="text-sm">₮</span>
                </div>
                <Button type="button" size="icon" variant="ghost" aria-label={expanded ? "Хураах" : "Дэлгэх"} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : m.code)}>
                  <ChevronDown className={cn("transition-transform", expanded && "rotate-180")} aria-hidden />
                </Button>
              </div>
              <p className="px-3 pb-3 text-xs text-muted-foreground">
                {units.length ? `${units.length} хороо · ${byDistrict.map((x) => `${x.d.name} ${x.ks.length}`).join(", ")}` : "Хороо оноогоогүй"}
                {m.extraAreas.length ? ` · бусад ${m.extraAreas.length} нэгж` : ""}
                {!m.deliverable ? " · Хүргэлт хийхгүй" : m.remote ? " · Орон нутаг (унаагаар)" : ""}
              </p>

              {expanded ? (
                <div className="flex flex-col gap-4 border-t p-3">
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" className="size-4 accent-foreground" checked={m.deliverable} onChange={(e) => patchMeta(m.code, { deliverable: e.target.checked })} />
                      Хүргэлт хийнэ
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" className="size-4 accent-foreground" checked={m.remote} onChange={(e) => patchMeta(m.code, { remote: e.target.checked })} />
                      Орон нутаг (унаанд тавина, «Унаа явах газар» асууна)
                    </label>
                  </div>

                  {byDistrict.map(({ d, ks }) => (
                    <div key={d.code} className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium">
                        {d.name} <span className="text-muted-foreground">({ks.length}/{d.khoroos!.length})</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ks.map((k) => {
                          const unit = `${d.code}:${k}`;
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => toggleUnit(unit)}
                              aria-pressed={selected.has(unit)}
                              className={cn("min-w-9 rounded border px-2 py-1 text-xs", selected.has(unit) ? "border-foreground bg-foreground text-background" : "border-border-strong hover:bg-muted")}
                            >
                              {k}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {adding?.zone === m.code ? (
                    <AddPanel
                      district={adding.district}
                      onDistrict={(district) => setAdding({ zone: m.code, district })}
                      assign={assign}
                      metas={metas}
                      onAdd={(units) => {
                        setAssign((a) => {
                          const n = new Map(a);
                          for (const u of units) n.set(u, m.code);
                          return n;
                        });
                        setAdding(null);
                        touch();
                      }}
                      onCancel={() => setAdding(null)}
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="secondary" onClick={() => setAdding({ zone: m.code, district: DISTRICTS[0].code })}>
                        <Plus aria-hidden /> Хороо нэмэх
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => removeZone(m.code)}>
                        <Trash2 aria-hidden /> Бүс устгах
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Button type="button" size="sm" variant="outline" className="self-start" onClick={addZone}>
        <Plus aria-hidden /> Бүс нэмэх
      </Button>

      <div className="grid gap-3 rounded bg-muted p-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
          <input
            type="checkbox"
            className="size-4 accent-foreground"
            checked={pickup.enabled}
            onChange={(e) => {
              setPickup({ ...pickup, enabled: e.target.checked });
              touch();
            }}
          />
          Очиж авах боломжтой
        </label>
        <Field label="Нэр" htmlFor="pickup-label">
          <Input
            id="pickup-label"
            value={pickup.label}
            maxLength={80}
            onChange={(e) => {
              setPickup({ ...pickup, label: e.target.value });
              touch();
            }}
          />
        </Field>
        <Field label="Тайлбар" htmlFor="pickup-note">
          <Input
            id="pickup-note"
            value={pickup.note}
            maxLength={300}
            onChange={(e) => {
              setPickup({ ...pickup, note: e.target.value });
              touch();
            }}
          />
        </Field>
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={pending || !dirty}>
          {pending ? "Хадгалж байна…" : "Хадгалах"}
        </Button>
        {dirty ? <span className="text-sm text-warning">Хадгалаагүй өөрчлөлт байна</span> : null}
      </div>

      {selected.size ? (
        <div className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-2 border-t bg-background p-3 shadow-lg">
          <span className="text-sm">
            {selected.size} хороо ({selectedFrom} бүсээс) сонгогдлоо. Аль бүс рүү шилжүүлэх вэ?
          </span>
          {metas
            .filter((m) => m.code !== selectedFrom)
            .map((m) => (
              <Button key={m.code} type="button" size="sm" variant="outline" onClick={() => moveSelected(m.code)}>
                {m.code}
              </Button>
            ))}
          <Button type="button" size="sm" variant="ghost" onClick={() => moveSelected(null)}>
            Оноолтоос хасах
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Болих
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function AddPanel({
  district,
  onDistrict,
  assign,
  metas,
  onAdd,
  onCancel,
}: {
  district: string;
  onDistrict: (d: string) => void;
  assign: Map<string, string>;
  metas: Meta[];
  onAdd: (units: string[]) => void;
  onCancel: () => void;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const d = DISTRICT_BY_CODE.get(district)!;
  const free = d.khoroos!.filter((k) => !assign.has(`${d.code}:${k}`));
  const zoneName = (code: string) => metas.find((m) => m.code === code)?.code ?? code;
  return (
    <div className="flex flex-col gap-3 rounded bg-muted p-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Дүүрэг" htmlFor="add-district">
          <Select
            id="add-district"
            className="h-9 w-48 text-sm"
            value={district}
            onChange={(e) => {
              onDistrict(e.target.value);
              setPicked(new Set());
            }}
          >
            {DISTRICTS.map((x) => (
              <option key={x.code} value={x.code}>
                {x.name}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="button" size="sm" variant="ghost" onClick={() => setPicked(new Set(free.map((k) => `${d.code}:${k}`)))} disabled={!free.length}>
          Бүгдийг сонгох
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Оноогдоогүй хороог дарж сонгоно. Өөр бүсэд байгаа хороог тэр бүсээс нь шилжүүлнэ.</p>
      <div className="flex flex-wrap gap-1.5">
        {d.khoroos!.map((k) => {
          const unit = `${d.code}:${k}`;
          const owner = assign.get(unit);
          return (
            <button
              key={k}
              type="button"
              disabled={!!owner}
              title={owner ? `${zoneName(owner)} бүсэд` : undefined}
              onClick={() =>
                setPicked((s) => {
                  const n = new Set(s);
                  if (n.has(unit)) n.delete(unit);
                  else n.add(unit);
                  return n;
                })
              }
              className={cn(
                "min-w-9 rounded border px-2 py-1 text-xs",
                owner ? "cursor-not-allowed border-dashed text-muted-foreground" : picked.has(unit) ? "border-foreground bg-foreground text-background" : "border-border-strong bg-background hover:bg-muted",
              )}
            >
              {k}
              {owner ? <sup className="ml-0.5">{owner}</sup> : null}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={!picked.size} onClick={() => onAdd([...picked])}>
          {picked.size} хороо нэмэх
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Болих
        </Button>
      </div>
    </div>
  );
}
