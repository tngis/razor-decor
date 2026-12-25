"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { useLeaveTo } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { FormCard } from "@/features/admin/ui/card";
import { ChoiceGroup } from "@/features/admin/ui/choice-group";
import { useConfirm } from "@/features/admin/ui/confirm";
import { focusInvalid, FormActionBar, useLeaveGuard } from "@/features/admin/ui/form-parts";
import { Field, Input, Textarea } from "@/features/admin/ui/input";
import { CheckRow } from "@/features/admin/ui/multi-check";
import { offline } from "@/features/admin/ui/offline";
import { RichTextField } from "@/features/admin/ui/rich-text-field";
import { Select } from "@/features/admin/ui/select";
import type { AiProductContext } from "./ai/presets";
import { productSchema, slugify, type ProductInput } from "./schema";
import type { RowVariant } from "./stock";
import { TagsPicker, type Tag } from "./tags-picker";
import { fillSkus, variantProblem, type Catalog } from "./variants";
import { VariantsEditor } from "./variants-editor";

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  categoryId: string | null;
  kind: "standard" | "plate";
  shortDescription: string;
  descriptionHtml: string;
  specs: { label: string; value: string }[];
  customization: { mainMax: number; subMax: number; logo: boolean } | null;
  bundleNote: string;
  leadTimeDays: number | null;
  isReturnable: boolean;
  isActive: boolean;
  isFeatured: boolean;
};

/** Everything the form holds, pictures excepted. */
export type ProductDraft = { product: ProductFormValues; tagIds: string[] } & Catalog;

export type SaveProduct = (
  draft: { product: ProductInput; tagIds: string[] } & Catalog,
  /** What it was opened with, and which parts are no longer the same. */
  opened: ProductDraft,
  changed: { product: boolean; catalog: boolean; tags: boolean },
) => Promise<{ ok: true; message: string } | { error: string; stockChanged?: boolean }>;

const LIST = "/admin/products";
const DEFAULT_PLATE = { mainMax: 8, subMax: 20, logo: true };

/** The fields that can be refused, and which input each is. */
const INPUT = { name: "p-name", slug: "p-slug", leadTimeDays: "p-lead", mainMax: "p-main", subMax: "p-sub" };
type Refusable = keyof typeof INPUT;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const KINDS = [
  { value: "standard", label: "Энгийн бараа" },
  { value: "plate", label: "Дугаар / тохируулгатай" },
];
const STATUSES = [
  { value: "hidden", label: "Нуусан", hint: "Сайтад харагдахгүй" },
  { value: "active", label: "Идэвхтэй", hint: "Сайтад зарагдана" },
] as const;

/**
 * One product on one page, saved by one button, new or not. The pictures come
 * first (`gallery`): they are what one has in hand when starting.
 */
export function ProductForm({
  initial,
  categories,
  tags,
  images,
  live = [],
  gallery,
  save,
  submitLabel,
  unsavedImages = false,
  children,
}: {
  initial: ProductDraft;
  categories: { id: string; name: string }[];
  tags: Tag[];
  /** The pictures a variant can be shown with. */
  images: { url: string; alt: string }[];
  /** The variants as they are in the database. */
  live?: RowVariant[];
  gallery: (context: AiProductContext, colorValues: string[]) => ReactNode;
  save: SaveProduct;
  submitLabel: string;
  /** Pictures that are lost if the form is left now. */
  unsavedImages?: boolean;
  /** Under the buttons. */
  children?: ReactNode;
}) {
  const leaveTo = useLeaveTo(LIST);
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [v, setV] = useState(initial.product);
  const [catalog, setCatalog] = useState({ options: initial.options, variants: initial.variants });
  const [tagIds, setTagIds] = useState(initial.tagIds);
  // What it was opened with: the page's data is refreshed while pictures are saved.
  const [opened] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.product.id));
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Refusable, string>>>({});
  const [showVariantErrors, setShowVariantErrors] = useState(false);

  const changed = {
    product: !same(v, opened.product),
    catalog: !same(catalog, { options: opened.options, variants: opened.variants }),
    tags: !same([...tagIds].sort(), [...opened.tagIds].sort()),
  };
  const dirty = changed.product || changed.catalog || changed.tags || unsavedImages;
  const busy = pending || leaving;
  const leaveDialog = useLeaveGuard(dirty && !leaving);

  const set = <K extends keyof ProductFormValues>(k: K, value: ProductFormValues[K]) => setV((s) => ({ ...s, [k]: value }));
  const refused = (k: Refusable) => ({ id: INPUT[k], "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${INPUT[k]}-error` : undefined });
  const accept = (...keys: Refusable[]) => setErrors((all) => ({ ...all, ...Object.fromEntries(keys.map((k) => [k, undefined])) }));
  const plate = v.customization ?? DEFAULT_PLATE;
  const category = categories.find((c) => c.id === v.categoryId)?.name ?? null;
  const colorValues = catalog.options.filter((o) => o.type === "color").flatMap((o) => o.values.map((x) => x.value).filter(Boolean));

  function leave() {
    setLeaving(true);
    leaveTo();
  }

  async function cancel() {
    if (dirty) {
      const ok = await confirm({
        title: "Хадгалаагүй өөрчлөлт байна",
        description: "Одоо гарвал энд хийсэн засвар тань алдагдана. Гарах уу?",
        confirmLabel: "Гарах",
        cancelLabel: "Үргэлжлүүлэх",
        destructive: true,
      });
      if (!ok) return;
    }
    leave();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || uploading) return;
    const slug = slugify(v.slug);
    const product: ProductInput = { ...v, slug, specs: v.specs.filter((s) => s.label.trim() && s.value.trim()), customization: v.kind === "plate" ? plate : null };
    const issues = changed.product || !v.id ? (productSchema.safeParse(product).error?.issues ?? []) : [];
    const fields: typeof errors = {};
    let other: string | null = null;
    for (const issue of issues) {
      const field = String(issue.path.at(-1));
      if (field in INPUT) fields[field as Refusable] ??= issue.message;
      else other ??= issue.message;
    }
    const wrong = catalog.variants.filter(variantProblem).length;
    setErrors(fields);
    setShowVariantErrors(wrong > 0);
    setError(other ?? (wrong ? `${wrong} хувилбарын үнийг шалгана уу: «Зарна» тэмдэгтэй бол үнэтэй, хуучин үнэ нь одоогийнхоосоо их байна.` : null));
    if (issues.length || wrong) return focusInvalid();
    start(async () => {
      const r = await save({ product, options: catalog.options, variants: fillSkus(catalog.variants, slug, opened.variants), tagIds }, opened, changed).catch(offline);
      if ("error" in r) {
        setError(r.error);
        // The new numbers are on the screen now: what is saved next is meant to replace those.
        if ("stockChanged" in r && r.stockChanged) setCatalog((c) => ({ ...c, variants: c.variants.map((x) => ({ ...x, stockFrom: undefined })) }));
        return;
      }
      toast.success(r.message);
      leave();
    });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      // Enter in a one-line field must not save a long form half-filled.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
      onChange={() => setError(null)}
      className="space-y-6"
    >
      {confirmDialog}
      {leaveDialog}
      {gallery({ name: v.name, category, shortDescription: v.shortDescription || null }, colorValues)}

      <FormCard title="Үндсэн мэдээлэл">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Нэр" htmlFor="p-name" error={errors.name}>
            <Input
              {...refused("name")}
              maxLength={160}
              value={v.name}
              onChange={(e) => {
                const name = e.target.value;
                accept("name", ...(slugTouched ? [] : (["slug"] as const)));
                setV((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name) }));
              }}
            />
          </Field>
          <Field label="Slug (хаяг)" htmlFor="p-slug" tip={`Дэлгүүр дэх хаяг: /products/${v.slug || "…"}. Солибол хуучин холбоос ажиллахаа болино.`} error={errors.slug}>
            <Input
              {...refused("slug")}
              maxLength={80}
              value={v.slug}
              onChange={(e) => {
                setSlugTouched(true);
                accept("slug");
                set("slug", e.target.value.toLowerCase());
              }}
              onBlur={() => set("slug", slugify(v.slug))}
            />
          </Field>
          <Field label="Ангилал" htmlFor="p-category">
            <Select
              id="p-category"
              value={v.categoryId ?? ""}
              onValueChange={(id) => set("categoryId", id || null)}
              options={[{ value: "", label: "Ангилалгүй" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
            />
          </Field>
          <Field label="Төрөл" htmlFor="p-kind" tip="Дугаар / тохируулгатай барааг захиалахдаа хэрэглэгч бичвэр, лого оруулна.">
            <Select id="p-kind" value={v.kind} onValueChange={(kind) => set("kind", kind as ProductFormValues["kind"])} options={KINDS} />
          </Field>
          <Field label="Хийгдэх хугацаа (хоног)" htmlFor="p-lead" tip="Захиалгаар хийдэг бол хэдэн хоногт бэлэн болохыг бичнэ. Хоосон бол бэлэн бараа." error={errors.leadTimeDays}>
            <Input
              {...refused("leadTimeDays")}
              type="number"
              inputMode="numeric"
              min={0}
              max={365}
              placeholder="Бэлэн бараа"
              value={v.leadTimeDays ?? ""}
              onChange={(e) => {
                accept("leadTimeDays");
                set("leadTimeDays", e.target.value === "" ? null : Number(e.target.value));
              }}
            />
          </Field>
          <Field label="Багцын тайлбар" htmlFor="p-bundle">
            <Input id="p-bundle" maxLength={200} placeholder="Жишээ: Нэг иж бүрдэлд 4 ширхэг" value={v.bundleNote} onChange={(e) => set("bundleNote", e.target.value)} />
          </Field>
        </div>

        {v.kind === "plate" ? (
          <div className="space-y-4 rounded-xl bg-secondary/40 p-4">
            <h3 className="text-sm font-medium">Дугаарын тохиргоо</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Үндсэн бичвэр (тэмдэгт)" htmlFor="p-main" error={errors.mainMax}>
                <Input
                  {...refused("mainMax")}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={40}
                  value={plate.mainMax || ""}
                  onChange={(e) => {
                    accept("mainMax");
                    set("customization", { ...plate, mainMax: Number(e.target.value) });
                  }}
                />
              </Field>
              <Field label="Дэд бичвэр (тэмдэгт)" htmlFor="p-sub" tip="0 бол дэд бичвэргүй." error={errors.subMax}>
                <Input
                  {...refused("subMax")}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={60}
                  value={plate.subMax}
                  onChange={(e) => {
                    accept("subMax");
                    set("customization", { ...plate, subMax: Number(e.target.value) });
                  }}
                />
              </Field>
            </div>
            <CheckRow label="Хэрэглэгч лого оруулж болно" checked={plate.logo} onChange={(e) => set("customization", { ...plate, logo: e.target.checked })} />
          </div>
        ) : null}
      </FormCard>

      <FormCard title="Дэлгэрэнгүй тайлбар">
        <Field label="Богино тайлбар" htmlFor="p-short" tip="Барааны жагсаалт, хайлтын үр дүнд харагдана.">
          <Textarea id="p-short" rows={3} maxLength={300} value={v.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} />
        </Field>
        <RichTextField
          id="p-desc"
          label="Дэлгэрэнгүй"
          tip="Барааны хуудасны «Тайлбар» хэсэгт яг ингэж харагдана."
          value={v.descriptionHtml}
          onChange={(html) => set("descriptionHtml", html)}
          onBusyChange={setUploading}
          placeholder="Материал, хэрэглээ, суурилуулах заавар…"
          className="min-h-48"
        />
      </FormCard>

      <FormCard
        title="Үзүүлэлт"
        aside={
          <Button type="button" size="sm" variant="secondary" onClick={() => set("specs", [...v.specs, { label: "", value: "" }])}>
            <Plus aria-hidden /> Мөр нэмэх
          </Button>
        }
      >
        {v.specs.length === 0 ? <p className="text-sm text-muted-foreground">Материал, хэмжээ, жин гэх мэт үзүүлэлт нэмнэ үү.</p> : null}
        <div className="space-y-2">
          {v.specs.map((s, i) => {
            const patch = (p: Partial<typeof s>) => set("specs", v.specs.map((x, j) => (j === i ? { ...x, ...p } : x)));
            return (
              <div key={i} className="flex gap-2">
                <Input aria-label={`${i + 1}-р үзүүлэлтийн нэр`} placeholder="Материал" maxLength={80} className="w-1/3" value={s.label} onChange={(e) => patch({ label: e.target.value })} />
                <Input aria-label={`${s.label || `${i + 1}-р үзүүлэлт`}: утга`} placeholder="Зэвэрдэггүй ган" maxLength={300} className="flex-1" value={s.value} onChange={(e) => patch({ value: e.target.value })} />
                <Button type="button" size="icon" variant="ghost" className="max-md:size-11" aria-label={`${s.label || `${i + 1}-р үзүүлэлт`}: устгах`} onClick={() => set("specs", v.specs.filter((_, j) => j !== i))}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            );
          })}
        </div>
      </FormCard>

      <VariantsEditor
        slug={v.slug}
        options={catalog.options}
        variants={catalog.variants}
        opened={opened.variants}
        onChange={setCatalog}
        images={images}
        live={live}
        showErrors={showVariantErrors}
      />

      <FormCard title="Шошго ба төлөв">
        <ChoiceGroup label="Барааны төлөв" name="status" options={STATUSES} value={v.isActive ? "active" : "hidden"} onChange={(s) => set("isActive", s === "active")} />
        <div className="grid gap-2 sm:grid-cols-2">
          <CheckRow label="Онцлох бараа" hint="Нүүр хуудасны «Онцлох» хэсэгт гарна." checked={v.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} />
          <CheckRow label="Буцаах боломжтой" hint="Хэрэглэгч буцаалтын хүсэлт гаргаж чадна." checked={v.isReturnable} onChange={(e) => set("isReturnable", e.target.checked)} />
        </div>
        <TagsPicker allTags={tags} selected={tagIds} onChange={setTagIds} />
      </FormCard>

      <FormActionBar error={error} hint={v.id ? (dirty ? "Хадгалаагүй өөрчлөлт байна" : "Өөрчлөлт алга") : "Шинэ бараа: хадгалмагц жагсаалтад нэмэгдэнэ"}>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => void cancel()}>
          Болих
        </Button>
        <Button type="submit" loading={busy} disabled={uploading}>
          {submitLabel}
        </Button>
      </FormActionBar>
      {children}
    </form>
  );
}
