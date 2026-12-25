"use client";

import { Pencil, Plus, Trash2, Wand2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { FormCard } from "@/features/admin/ui/card";
import { Checkbox } from "@/features/admin/ui/checkbox";
import { useConfirm } from "@/features/admin/ui/confirm";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { Field, FieldError, Input } from "@/features/admin/ui/input";
import { Select } from "@/features/admin/ui/select";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProductThumb } from "./product-thumb";
import { OPTION_TYPE_LABEL, OPTION_TYPES } from "./schema";
import type { RowVariant } from "./stock";
import { NEW_VARIANT, autoSku, comboKey, comboLabel, fromCombinations, renameOption, renameValue, variantProblem, type Catalog, type EditorOption, type EditorVariant } from "./variants";

const TYPE_OPTIONS = OPTION_TYPES.map((t) => ({ value: t, label: OPTION_TYPE_LABEL[t] }));

/** Digits only: a price or a stock is a whole number, or nothing yet. */
const whole = (s: string) => Math.max(0, Math.round(Number(s) || 0));

type Props = Catalog & {
  slug: string;
  /** The variants the page was opened with. */
  opened: EditorVariant[];
  onChange: (next: Catalog) => void;
  images: { url: string; alt: string }[];
  /** The variants as they are in the database: their stock and what orders hold. */
  live: RowVariant[];
  /** After the first try to save. */
  showErrors: boolean;
};

export function VariantsEditor({ slug, options, variants, opened, onChange, images, live, showErrors }: Props) {
  const [confirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState<number | null>(null);
  const setOptions = (next: EditorOption[]) => onChange({ options: next, variants });
  const setVariants = (next: EditorVariant[]) => onChange({ options, variants: next });
  const patchOption = (i: number, patch: Partial<EditorOption>) => setOptions(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const patchVariant = (i: number, patch: Partial<EditorVariant>) => setVariants(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  /** Two of the same name could not be told apart afterwards. */
  function isTaken(names: string[], i: number, name: string) {
    const taken = !!name && names.some((x, j) => j !== i && x.toLowerCase() === name.toLowerCase());
    if (taken) toast.error(`«${name}» аль хэдийн байна.`);
    return taken;
  }

  function removeOption(i: number) {
    const { name } = options[i];
    onChange({
      options: options.filter((_, j) => j !== i),
      variants: variants.map((v) => ({ ...v, options: Object.fromEntries(Object.entries(v.options).filter(([k]) => k !== name)) })),
    });
  }

  async function generate() {
    const { next, dropped } = fromCombinations({ options, variants }, opened);
    // An empty row nobody has filled in is no loss.
    if (dropped.some((v) => v.id || v.sku || v.price || v.stock)) {
      const ok = await confirm({
        title: `${dropped.length} хувилбар хасагдана`,
        description: "Сонголтын хослолд таарахгүй байна. Хадгалтал юу ч устахгүй, захиалгад орсон нь устахгүй нуугдана.",
        confirmLabel: "Үргэлжлүүлэх",
      });
      if (!ok) return;
    }
    setVariants(next);
    toast.message(`${next.length} хувилбар боллоо. Үнэ, үлдэгдлээ шалгаад хадгална уу.`);
  }

  function addVariant() {
    setVariants([...variants, { ...NEW_VARIANT, options: Object.fromEntries(options.map((o) => [o.name, o.values[0]?.value ?? ""])), price: variants[0]?.price ?? 0 }]);
    if (options.length) setEditing(variants.length);
  }

  async function removeVariant(i: number) {
    const held = live.find((l) => l.id === variants[i].id)?.reserved ?? 0;
    if (held) {
      const ok = await confirm({
        title: "Энэ хувилбарыг хасах уу?",
        description: `${held} ширхэг нь төлбөр хүлээж буй захиалгад түгжигдсэн тул устахгүй, зөвхөн нуугдана.`,
        confirmLabel: "Хасах",
        destructive: true,
      });
      if (!ok) return;
    }
    setVariants(variants.filter((_, j) => j !== i));
  }

  const active = variants.filter((v) => v.isActive);
  const lowest = Math.min(...active.map((v) => v.price));

  return (
    <>
      {confirmDialog}
      <FormCard
        title="Сонголт"
        tip="Өнгө, материал, хэмжээ гэх мэт. Хослол бүр нэг хувилбар болно. Нэг л янзаар зарах бараанд хэрэггүй."
        aside={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={options.length >= 5}
            onClick={() =>
              setOptions([...options, { name: options.length ? "" : "Өнгө", type: options.length ? "other" : "color", helpText: "", values: [{ value: "", swatch: "" }] }])
            }
          >
            <Plus aria-hidden /> Сонголт нэмэх
          </Button>
        }
      >
        {options.length === 0 ? <p className="text-sm text-muted-foreground">Сонголтгүй бараа: доорх ганц хувилбараар зарагдана.</p> : null}
        {options.map((o, i) => (
          <div key={i} className="space-y-3 rounded-xl bg-secondary/40 p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[10rem_9rem_minmax(0,1fr)_auto]">
              <NameInput
                aria-label="Сонголтын нэр"
                placeholder="Өнгө"
                maxLength={40}
                value={o.name}
                onName={(name) => isTaken(options.map((x) => x.name), i, name) || onChange(renameOption({ options, variants }, i, name))}
              />
              <Button type="button" size="icon" variant="ghost" aria-label={`${o.name || "Сонголт"}: устгах`} className="max-md:size-11 sm:order-last" onClick={() => removeOption(i)}>
                <Trash2 aria-hidden />
              </Button>
              <Select
                aria-label="Сонголтын төрөл"
                value={o.type}
                onValueChange={(type) => patchOption(i, { type: type as EditorOption["type"] })}
                options={TYPE_OPTIONS}
                className="max-sm:col-span-full"
              />
              <Input
                aria-label="Тусламж текст"
                placeholder="Тайлбар (жишээ: хэмжээний заавар)"
                maxLength={300}
                className="max-sm:col-span-full"
                value={o.helpText}
                onChange={(e) => patchOption(i, { helpText: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {o.values.map((val, j) => (
                <span key={j} className="field-edge flex h-11 items-center gap-1.5 rounded-md bg-secondary pl-2.5 has-focus-visible:outline-2 has-focus-visible:outline-ring md:h-9">
                  {o.type === "color" ? (
                    <>
                      <span className="size-4 shrink-0 rounded-full ring-1 ring-hairline-strong" style={{ background: val.swatch || "transparent" }} aria-hidden />
                      <input
                        aria-label={`${val.value || "Утга"}: өнгөний код`}
                        placeholder="#000000"
                        className="w-18 bg-transparent font-mono text-xs outline-none placeholder:text-muted-foreground max-md:text-base"
                        value={val.swatch}
                        onChange={(e) => patchOption(i, { values: o.values.map((x, l) => (l === j ? { ...x, swatch: e.target.value } : x)) })}
                      />
                    </>
                  ) : null}
                  <NameInput
                    bare
                    aria-label={`${o.name || "Сонголт"}: ${j + 1}-р утга`}
                    placeholder="Утга"
                    maxLength={60}
                    className="w-28 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
                    value={val.value}
                    onName={(value) => isTaken(o.values.map((x) => x.value), j, value) || onChange(renameValue({ options, variants }, i, j, value))}
                  />
                  <button
                    type="button"
                    aria-label={`${val.value || "Утга"}: хасах`}
                    className="flex h-full w-9 items-center justify-center text-muted-foreground transition-colors hover:text-danger"
                    onClick={() => patchOption(i, { values: o.values.filter((_, l) => l !== j) })}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              ))}
              <Button type="button" size="sm" variant="ghost" onClick={() => patchOption(i, { values: [...o.values, { value: "", swatch: "" }] })}>
                <Plus aria-hidden /> Утга
              </Button>
            </div>
          </div>
        ))}
        {options.length ? (
          <Button type="button" variant="secondary" onClick={() => void generate()}>
            <Wand2 aria-hidden /> Сонголтоос хувилбар үүсгэх
          </Button>
        ) : null}
      </FormCard>

      <FormCard
        title="Үнэ ба үлдэгдэл"
        tip="«Зарна»-г авсан хувилбар дэлгүүрт харагдахгүй. Хуучин үнийг зурж харуулна, хоосон бол харагдахгүй."
        aside={
          <Button type="button" size="sm" variant="secondary" onClick={addVariant}>
            <Plus aria-hidden /> Хувилбар нэмэх
          </Button>
        }
      >
        {variants.length === 0 ? (
          <p className="rounded-md bg-warning/10 px-3 py-2 text-sm text-warning">Хувилбар алга. Үнэ, үлдэгдэлтэй дор хаяж нэг хувилбаргүй бараа зарагдахгүй.</p>
        ) : (
          <div role="group" aria-label="Хувилбарууд" className="overflow-hidden rounded-lg bg-muted/20 text-sm">
            <div aria-hidden className={cn(ROW, "bg-muted/50 py-2 text-xs font-medium text-muted-foreground max-md:hidden")}>
              <span>Хувилбар</span>
              <span>Үнэ (₮)</span>
              <span>Хуучин үнэ (₮)</span>
              <span>Үлдэгдэл</span>
              <span>Зарна</span>
            </div>
            {variants.map((v, i) => (
              <VariantRow
                key={v.id ?? `new-${i}`}
                slug={slug}
                variant={v}
                options={options}
                live={live.find((l) => l.id === v.id)}
                showErrors={showErrors}
                onPatch={(patch) => patchVariant(i, patch)}
                onEdit={() => setEditing(i)}
                onRemove={() => void removeVariant(i)}
              />
            ))}
          </div>
        )}
        {lowest > 0 && active.length ? <p className="text-xs text-muted-foreground">Жагсаалтад харагдах эхлэх үнэ: {formatMNT(lowest)}</p> : null}
      </FormCard>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing !== null && variants[editing] ? (
          <VariantDialog
            key={editing}
            slug={slug}
            variant={variants[editing]}
            options={options}
            images={images}
            taken={(combo) => variants.some((v, j) => j !== editing && comboKey(v.options) === comboKey(combo))}
            onDone={(patch) => {
              patchVariant(editing, patch);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </Dialog>
    </>
  );
}

/**
 * Keeps what is typed to itself until it is left. The variants are renamed with
 * it, and on the way to «300» stands «30», which may be another one's name.
 */
function NameInput({ value, onName, bare, ...props }: Omit<React.ComponentProps<"input">, "value" | "onChange" | "onBlur"> & { value: string; onName: (name: string) => void; bare?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  const Tag = bare ? "input" : Input;
  return (
    <Tag
      {...props}
      value={typed ?? value}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTyped(e.target.value)}
      onBlur={() => {
        setTyped(null);
        const name = typed?.trim() ?? value;
        if (name !== value) onName(name);
      }}
    />
  );
}

/** One line on a computer; on a phone the name and the buttons, then the three numbers under them. */
const ROW = "grid grid-cols-3 gap-x-2 gap-y-2 px-3 md:grid-cols-[minmax(0,1fr)_8rem_8rem_8rem_7.5rem] md:gap-x-3";

function VariantRow({
  slug,
  variant: v,
  options,
  live,
  showErrors,
  onPatch,
  onEdit,
  onRemove,
}: {
  slug: string;
  variant: EditorVariant;
  options: EditorOption[];
  live: RowVariant | undefined;
  showErrors: boolean;
  onPatch: (patch: Partial<EditorVariant>) => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const label = comboLabel(options, v);
  // One that is not sold may keep a value that is no longer offered.
  const missing = v.isActive ? options.filter((o) => !o.values.some((x) => x.value.trim() && x.value === v.options[o.name])).map((o) => o.name || "нэргүй") : [];
  const problem = showErrors ? variantProblem(v) : null;
  const stock = v.stock ?? live?.stock ?? 0;
  const tooLow = !!live && stock < live.reserved;
  const stockNote = live ? [v.stock === null ? "" : `Одоо ${live.stock}`, live.reserved ? `${live.reserved} нь захиалгад` : ""].filter(Boolean).join(" · ") : "";
  const field = "h-11 px-2.5 tabular-nums md:h-9";
  return (
    <div role="group" aria-label={label} className={cn(ROW, "items-start py-3 odd:bg-muted/40 md:py-2")}>
      <button type="button" onClick={onEdit} className={cn("group/name flex min-w-0 items-center gap-2.5 text-left max-md:order-1 max-md:col-span-2 md:min-h-9", !v.isActive && "opacity-60")}>
        {v.imageUrl ? <ProductThumb url={v.imageUrl} className="size-9" /> : null}
        <span className="min-w-0">
          <span className="block truncate font-medium group-hover/name:underline">{label}</span>
          {missing.length ? (
            <span className="block text-xs text-danger">{missing.join(", ")} сонгоогүй</span>
          ) : (
            <span className="block truncate font-mono text-xs text-muted-foreground">{v.sku || autoSku(slug, v.options) || "SKU автоматаар"}</span>
          )}
        </span>
      </button>
      <span className="max-md:order-3">
        <PhoneLabel>Үнэ (₮)</PhoneLabel>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          step={100}
          aria-label={`${label}: үнэ`}
          aria-invalid={problem?.at === "price"}
          placeholder="0"
          className={field}
          value={v.price || ""}
          onChange={(e) => onPatch({ price: whole(e.target.value) })}
        />
      </span>
      <span className="max-md:order-3">
        <PhoneLabel>Хуучин үнэ</PhoneLabel>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          step={100}
          aria-label={`${label}: хуучин үнэ`}
          aria-invalid={problem?.at === "compareAt"}
          placeholder="—"
          className={field}
          value={v.compareAtPrice ?? ""}
          onChange={(e) => onPatch({ compareAtPrice: e.target.value === "" ? null : whole(e.target.value) })}
        />
      </span>
      <span className="max-md:order-3">
        <PhoneLabel>Үлдэгдэл</PhoneLabel>
        <Input
          type="number"
          inputMode="numeric"
          min={live?.reserved ?? 0}
          aria-label={`${label}: үлдэгдэл`}
          aria-invalid={tooLow}
          placeholder="0"
          className={field}
          value={v.stock ?? live?.stock ?? ""}
          onChange={(e) => {
            const next = whole(e.target.value);
            onPatch(live && next === live.stock ? { stock: null, stockFrom: undefined } : { stock: next, stockFrom: live?.stock });
          }}
        />
        {stockNote ? <span className={cn("mt-1 block text-xs tabular-nums", tooLow ? "text-danger" : "text-muted-foreground")}>{stockNote}</span> : null}
      </span>
      <span className="flex items-center max-md:order-2 max-md:justify-end md:min-h-9">
        <Checkbox className="mr-auto max-md:mr-3" aria-label={`${label}: зарна`} title="Зарна" checked={v.isActive} onChange={(e) => onPatch({ isActive: e.target.checked })} />
        <Button type="button" size="icon" variant="ghost" className="size-9" aria-label={`${label}: засах`} onClick={onEdit}>
          <Pencil aria-hidden />
        </Button>
        <Button type="button" size="icon" variant="ghost" className="size-9" aria-label={`${label}: хасах`} onClick={onRemove}>
          <Trash2 aria-hidden />
        </Button>
      </span>
      {problem ? (
        <span className="col-span-full max-md:order-4">
          <FieldError>{problem.text}</FieldError>
        </span>
      ) : null}
    </div>
  );
}

const PhoneLabel = ({ children }: { children: React.ReactNode }) => (
  <span aria-hidden className="mb-1 block text-[11px] text-muted-foreground md:hidden">
    {children}
  </span>
);

/** What a variant is: its value of each option, its SKU and its picture. */
function VariantDialog({
  slug,
  variant,
  options,
  images,
  taken,
  onDone,
  onCancel,
}: {
  slug: string;
  variant: EditorVariant;
  options: EditorOption[];
  images: { url: string; alt: string }[];
  taken: (combo: Record<string, string>) => boolean;
  onDone: (patch: Partial<EditorVariant>) => void;
  onCancel: () => void;
}) {
  const [combo, setCombo] = useState(variant.options);
  const [sku, setSku] = useState(variant.sku);
  const [imageUrl, setImageUrl] = useState(variant.imageUrl);
  const duplicate = options.length > 0 && taken(combo);
  return (
    <DialogContent
      title="Хувилбар засах"
      description={comboLabel(options, { ...variant, options: combo })}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Болих
          </Button>
          <Button type="button" disabled={duplicate} onClick={() => onDone({ options: combo, sku: sku.trim(), imageUrl })}>
            Болсон
          </Button>
        </>
      }
    >
      {options.length ? (
        <div className="grid grid-cols-2 gap-3">
          {options.map((o, i) => (
            <Field key={i} label={o.name || "Нэргүй"} htmlFor={`variant-option-${i}`}>
              <Select
                id={`variant-option-${i}`}
                value={combo[o.name] ?? ""}
                aria-invalid={duplicate}
                onValueChange={(value) => setCombo({ ...combo, [o.name]: value })}
                options={o.values.filter((x) => x.value.trim()).map((x) => ({ value: x.value, label: x.value }))}
              />
            </Field>
          ))}
        </div>
      ) : null}
      {duplicate ? <FieldError>Ийм хослолтой хувилбар аль хэдийн байна.</FieldError> : null}
      <Field label="SKU" htmlFor="variant-sku" hint="Хоосон бол барааны slug, сонголтоос үүснэ.">
        <Input id="variant-sku" value={sku} maxLength={64} placeholder={autoSku(slug, combo)} className="font-mono" onChange={(e) => setSku(e.target.value.toUpperCase())} />
      </Field>
      {images.length ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium leading-none">Зураг</legend>
          <div className="flex flex-wrap gap-2 p-0.5">
            {[null, ...images].map((img, i) => {
              const url = img?.url ?? null;
              return (
                <button
                  key={url ?? "none"}
                  type="button"
                  aria-pressed={imageUrl === url}
                  aria-label={img ? img.alt || `${i}-р зураг` : "Зураггүй"}
                  onClick={() => setImageUrl(url)}
                  className={cn("rounded-md outline-offset-2", imageUrl === url && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
                >
                  {img ? <ProductThumb url={img.url} className="size-14" /> : <span className="flex size-14 items-center justify-center rounded-md bg-secondary text-xs text-muted-foreground">Байхгүй</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </DialogContent>
  );
}
