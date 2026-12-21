"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Plus, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { formatMNT } from "@/lib/format";
import { saveOptionsAndVariants } from "./actions";
import { OPTION_TYPE_LABEL, OPTION_TYPES, slugify } from "./schema";

type OptionType = (typeof OPTION_TYPES)[number];

export type EditorOption = {
  name: string;
  type: OptionType;
  helpText: string;
  values: { value: string; swatch: string }[];
};

export type EditorVariant = {
  id?: string;
  sku: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  /** Read-only: held by unpaid orders. */
  reserved: number;
  imageUrl: string | null;
  isActive: boolean;
};

const comboKey = (o: Record<string, string>) => JSON.stringify(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

function cartesian(options: EditorOption[]): Record<string, string>[] {
  return options.reduce<Record<string, string>[]>(
    (acc, o) => acc.flatMap((combo) => o.values.filter((v) => v.value.trim()).map((v) => ({ ...combo, [o.name]: v.value }))),
    [{}],
  );
}

function makeSku(base: string, combo: Record<string, string>) {
  const parts = [base, ...Object.values(combo).map((v) => slugify(v))].filter(Boolean);
  return parts.join("-").toUpperCase().slice(0, 64);
}

const num = (s: string) => (s === "" ? 0 : Math.max(0, Math.round(Number(s) || 0)));

export function VariantsEditor({
  productId,
  productSlug,
  initialOptions,
  initialVariants,
  images,
  onChange,
}: {
  productId: string;
  productSlug: string;
  initialOptions: EditorOption[];
  initialVariants: EditorVariant[];
  images: { url: string; alt: string | null }[];
  /** Embedded in the new-product form: no own save button, every change is reported here instead. */
  onChange?: (options: EditorOption[], variants: EditorVariant[]) => void;
}) {
  const [pending, start] = useTransition();
  const [options, setOptions] = useState(initialOptions);
  const [variants, setVariants] = useState(initialVariants);
  const [dirty, setDirty] = useState(false);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    onChangeRef.current?.(options, variants);
  }, [options, variants]);
  const skuBase = productSlug.slice(0, 24);

  const updOptions = (next: EditorOption[]) => {
    setOptions(next);
    setDirty(true);
  };
  const updVariants = (next: EditorVariant[]) => {
    setVariants(next);
    setDirty(true);
  };
  const patchVariant = (i: number, patch: Partial<EditorVariant>) => updVariants(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  function renameOption(i: number, name: string) {
    const old = options[i].name;
    updOptions(options.map((o, j) => (j === i ? { ...o, name } : o)));
    setVariants((vs) =>
      vs.map((v) => {
        if (!(old in v.options)) return v;
        const { [old]: val, ...rest } = v.options;
        return { ...v, options: { ...rest, [name]: val } };
      }),
    );
  }

  function renameValue(i: number, j: number, value: string) {
    const o = options[i];
    const old = o.values[j].value;
    updOptions(options.map((x, k) => (k === i ? { ...x, values: x.values.map((y, l) => (l === j ? { ...y, value } : y)) } : x)));
    setVariants((vs) => vs.map((v) => (v.options[o.name] === old ? { ...v, options: { ...v.options, [o.name]: value } } : v)));
  }

  function removeOption(i: number) {
    const name = options[i].name;
    updOptions(options.filter((_, j) => j !== i));
    setVariants((vs) =>
      vs.map((v) => {
        const { [name]: _drop, ...rest } = v.options;
        void _drop;
        return { ...v, options: rest };
      }),
    );
  }

  function generate() {
    const combos = cartesian(options);
    const existing = new Map(variants.map((v) => [comboKey(v.options), v]));
    const fallbackPrice = variants[0]?.price ?? 0;
    const next = combos.map(
      (c) =>
        existing.get(comboKey(c)) ?? {
          sku: makeSku(skuBase, c),
          options: c,
          price: fallbackPrice,
          compareAtPrice: null,
          stock: 0,
          reserved: 0,
          imageUrl: null,
          isActive: true,
        },
    );
    const dropped = variants.filter((v) => !combos.some((c) => comboKey(c) === comboKey(v.options))).length;
    if (dropped && !confirm(`${dropped} variant хослолд таарахгүй тул хасагдана. Үргэлжлүүлэх үү?`)) return;
    updVariants(next);
    toast.message(`${next.length} variant. Үнэ, нөөцөө шалгаад хадгална уу.`);
  }

  function addVariant() {
    const combo = Object.fromEntries(options.map((o) => [o.name, o.values[0]?.value ?? ""]));
    updVariants([
      ...variants,
      { sku: makeSku(skuBase, combo) + (variants.length ? `-${variants.length + 1}` : ""), options: combo, price: variants[0]?.price ?? 0, compareAtPrice: null, stock: 0, reserved: 0, imageUrl: null, isActive: true },
    ]);
  }

  function save() {
    start(async () => {
      const r = await saveOptionsAndVariants({
        productId,
        options: options.map((o) => ({
          name: o.name,
          type: o.type,
          helpText: o.helpText,
          values: o.values.filter((v) => v.value.trim()).map((v) => ({ value: v.value, swatch: v.swatch })),
        })),
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          options: v.options,
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          stock: v.stock,
          imageUrl: v.imageUrl,
          isActive: v.isActive,
        })),
      });
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setDirty(false);
      toast.success(r.archived ? `Хадгаллаа. ${r.archived} variant захиалгад орсон тул устгалгүй нуулаа.` : "Хадгаллаа");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Сонголт</h2>
            <p className="text-sm text-muted-foreground">Өнгө, материал, хэмжээ гэх мэт. Хослол бүр нэг variant болно.</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={options.length >= 5}
            onClick={() => updOptions([...options, { name: options.length ? "" : "Өнгө", type: options.length ? "other" : "color", helpText: "", values: [{ value: "", swatch: "" }] }])}
          >
            <Plus aria-hidden /> Сонголт нэмэх
          </Button>
        </div>
        {options.map((o, i) => (
          <div key={i} className="flex flex-col gap-3 rounded bg-muted p-4">
            <div className="flex flex-wrap gap-2">
              <Input aria-label="Сонголтын нэр" placeholder="Өнгө" className="h-9 w-40 bg-background text-sm" value={o.name} onChange={(e) => renameOption(i, e.target.value)} />
              <Select
                aria-label="Төрөл"
                className="h-9 w-36 bg-background text-sm"
                value={o.type}
                onChange={(e) => updOptions(options.map((x, j) => (j === i ? { ...x, type: e.target.value as OptionType } : x)))}
              >
                {OPTION_TYPES.map((t) => (
                  <option key={t} value={t}>{OPTION_TYPE_LABEL[t]}</option>
                ))}
              </Select>
              <Input
                aria-label="Тусламж текст"
                placeholder="Тайлбар (жишээ: хэмжээний заавар)"
                className="h-9 min-w-48 flex-1 bg-background text-sm"
                value={o.helpText}
                onChange={(e) => updOptions(options.map((x, j) => (j === i ? { ...x, helpText: e.target.value } : x)))}
              />
              <Button type="button" size="sm" variant="ghost" aria-label="Сонголт устгах" onClick={() => removeOption(i)}>
                <Trash2 aria-hidden />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {o.values.map((val, j) => (
                <div key={j} className="flex items-center gap-1 rounded border bg-background px-1.5">
                  {o.type === "color" ? (
                    <>
                      <span className="size-5 shrink-0 rounded-full border" style={{ background: val.swatch || "transparent" }} aria-hidden />
                      <Input
                        aria-label="Өнгөний код"
                        placeholder="#000"
                        className="h-8 w-20 border-0 px-1 text-xs"
                        value={val.swatch}
                        onChange={(e) =>
                          updOptions(options.map((x, k) => (k === i ? { ...x, values: x.values.map((y, l) => (l === j ? { ...y, swatch: e.target.value } : y)) } : x)))
                        }
                      />
                    </>
                  ) : null}
                  <Input aria-label="Утга" placeholder="Утга" className="h-8 w-28 border-0 px-1 text-sm" value={val.value} onChange={(e) => renameValue(i, j, e.target.value)} />
                  <button
                    type="button"
                    aria-label="Утга устгах"
                    className="p-1 text-muted-foreground hover:text-foreground"
                    onClick={() => updOptions(options.map((x, k) => (k === i ? { ...x, values: x.values.filter((_, l) => l !== j) } : x)))}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => updOptions(options.map((x, k) => (k === i ? { ...x, values: [...x.values, { value: "", swatch: "" }] } : x)))}
              >
                <Plus aria-hidden /> Утга
              </Button>
            </div>
          </div>
        ))}
        {options.length ? (
          <div>
            <Button type="button" size="sm" variant="outline" onClick={generate}>
              <Wand2 aria-hidden /> Сонголтоос variant үүсгэх
            </Button>
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Variant ({variants.length})</h2>
            <p className="text-sm text-muted-foreground">Захиалсан тоог систем автоматаар тооцно. Нөөц захиалсан тооноос бага байж болохгүй.</p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addVariant}>
            <Plus aria-hidden /> Variant нэмэх
          </Button>
        </div>
        {variants.length === 0 ? (
          <p className="rounded bg-warning/15 p-3 text-sm text-warning">Variant алга. Дор хаяж нэг variant (үнэ, нөөц) нэмэхгүй бол бараа зарагдахгүй.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  {options.map((o, oi) => (
                    <th key={oi} className="px-1 py-2 font-semibold">{o.name || "—"}</th>
                  ))}
                  <th className="px-1 py-2 font-semibold">SKU</th>
                  <th className="px-1 py-2 font-semibold">Үнэ ₮</th>
                  <th className="px-1 py-2 font-semibold">Хуучин үнэ ₮</th>
                  <th className="px-1 py-2 font-semibold">Нөөц</th>
                  <th className="px-1 py-2 font-semibold">Захиалсан</th>
                  {images.length ? <th className="px-1 py-2 font-semibold">Зураг</th> : null}
                  <th className="px-1 py-2 font-semibold">Идэвхтэй</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {variants.map((v, i) => (
                  <tr key={v.id ?? `new-${i}`} className={v.isActive ? undefined : "opacity-60"}>
                    {options.map((o, oi) => (
                      <td key={oi} className="px-1 py-1">
                        <Select
                          aria-label={o.name}
                          className="h-9 w-28 px-2 text-sm"
                          value={o.values.some((x) => x.value === v.options[o.name]) ? v.options[o.name] : ""}
                          onChange={(e) => patchVariant(i, { options: { ...v.options, [o.name]: e.target.value } })}
                        >
                          <option value="" disabled>—</option>
                          {o.values.filter((x) => x.value.trim()).map((x) => (
                            <option key={x.value} value={x.value}>{x.value}</option>
                          ))}
                        </Select>
                      </td>
                    ))}
                    <td className="px-1 py-1">
                      <Input aria-label="SKU" className="h-9 w-40 px-2 font-mono text-xs" value={v.sku} onChange={(e) => patchVariant(i, { sku: e.target.value.toUpperCase() })} />
                    </td>
                    <td className="px-1 py-1">
                      <Input aria-label="Үнэ" type="number" min={0} step={100} className="h-9 w-28 px-2 text-sm" value={v.price} onChange={(e) => patchVariant(i, { price: num(e.target.value) })} />
                    </td>
                    <td className="px-1 py-1">
                      <Input
                        aria-label="Хуучин үнэ"
                        type="number"
                        min={0}
                        step={100}
                        className="h-9 w-28 px-2 text-sm"
                        value={v.compareAtPrice ?? ""}
                        onChange={(e) => patchVariant(i, { compareAtPrice: e.target.value === "" ? null : num(e.target.value) })}
                      />
                    </td>
                    <td className="px-1 py-1">
                      <Input aria-label="Нөөц" type="number" min={v.reserved} className="h-9 w-20 px-2 text-sm" value={v.stock} onChange={(e) => patchVariant(i, { stock: num(e.target.value) })} />
                    </td>
                    <td className="px-1 py-1 text-center">
                      {v.reserved ? <Badge tone="warning">{v.reserved}</Badge> : <span className="text-muted-foreground">0</span>}
                    </td>
                    {images.length ? (
                      <td className="px-1 py-1">
                        <Select aria-label="Зураг" className="h-9 w-28 px-2 text-xs" value={v.imageUrl ?? ""} onChange={(e) => patchVariant(i, { imageUrl: e.target.value || null })}>
                          <option value="">—</option>
                          {images.map((img, k) => (
                            <option key={img.url} value={img.url}>#{k + 1} {img.alt ?? ""}</option>
                          ))}
                        </Select>
                      </td>
                    ) : null}
                    <td className="px-1 py-1 text-center">
                      <input type="checkbox" aria-label="Идэвхтэй" className="size-4 accent-foreground" checked={v.isActive} onChange={(e) => patchVariant(i, { isActive: e.target.checked })} />
                    </td>
                    <td className="px-1 py-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label="Variant устгах"
                        onClick={() => {
                          if (v.reserved && !confirm("Энэ variant захиалгад түр хадгалагдсан байна. Хасвал устгахгүй, зөвхөн нуугдана. Үргэлжлүүлэх үү?")) return;
                          updVariants(variants.filter((_, j) => j !== i));
                        }}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {variants.length ? (
          <p className="text-xs text-muted-foreground">
            Доод үнэ: {formatMNT(Math.min(...(variants.filter((v) => v.isActive).map((v) => v.price).concat(variants.some((v) => v.isActive) ? [] : [0]))))} (автоматаар шинэчлэгдэнэ)
          </p>
        ) : null}
      </section>

      {onChange ? null : (
        <div className="flex items-center gap-3">
          <Button type="button" onClick={save} disabled={pending}>{pending ? "Хадгалж байна…" : "Сонголт, variant хадгалах"}</Button>
          {dirty ? <span className="text-sm text-warning">Хадгалаагүй өөрчлөлт байна</span> : null}
        </div>
      )}
    </div>
  );
}
