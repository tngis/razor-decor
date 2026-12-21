"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { saveProduct } from "./actions";
import { slugify, type ProductInput } from "./schema";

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

export const EMPTY_PRODUCT: ProductFormValues = {
  name: "",
  slug: "",
  categoryId: null,
  kind: "standard",
  shortDescription: "",
  descriptionHtml: "",
  specs: [],
  customization: null,
  bundleNote: "",
  leadTimeDays: null,
  isReturnable: true,
  isActive: false,
  isFeatured: false,
};

const DEFAULT_PLATE = { mainMax: 8, subMax: 20, logo: true };

export function ProductForm({
  initial,
  categories,
  top,
  bottom,
  onValuesChange,
  create,
}: {
  initial: ProductFormValues;
  categories: { id: string; name: string }[];
  /** Extra sections rendered above / below the product fields (new-product form: images, variants, tags). */
  top?: ReactNode;
  bottom?: ReactNode;
  onValuesChange?: (values: ProductFormValues) => void;
  /** Replaces the plain insert for a new product; returns the new id or an error. */
  create?: (product: ProductInput) => Promise<{ ok: true; id: string } | { error: string }>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [v, setV] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const set = <K extends keyof ProductFormValues>(k: K, value: ProductFormValues[K]) => setV((s) => ({ ...s, [k]: value }));
  const onValuesChangeRef = useRef(onValuesChange);
  useEffect(() => {
    onValuesChangeRef.current = onValuesChange;
  });
  useEffect(() => {
    onValuesChangeRef.current?.(v);
  }, [v]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const product: ProductInput = {
        ...v,
        specs: v.specs.filter((s) => s.label.trim() && s.value.trim()),
        customization: v.kind === "plate" ? (v.customization ?? DEFAULT_PLATE) : null,
      };
      const r = !v.id && create ? await create(product) : await saveProduct(product);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      if (v.id) {
        toast.success("Хадгаллаа");
        return;
      }
      toast.success(create ? `«${v.name}» нэмэгдлээ` : "Бараа үүслээ. Variant, зургаа нэмнэ үү.");
      setLeaving(true);
      router.push(`/admin/products/${r.id}`);
    });
  }

  const busy = pending || leaving;

  return (
    <form
      onSubmit={submit}
      // Enter in a single-line field must not submit a long form half-filled (textareas keep their newline).
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement && e.target.type !== "submit") e.preventDefault();
      }}
      className="flex flex-col gap-6"
    >
      {top}
      <section className="grid gap-4 rounded border p-5 md:grid-cols-2">
        <h2 className="text-lg font-semibold md:col-span-2">Үндсэн мэдээлэл</h2>
        <Field label="Нэр" htmlFor="p-name">
          <Input
            id="p-name"
            required
            value={v.name}
            onChange={(e) => {
              const name = e.target.value;
              setV((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name) }));
            }}
          />
        </Field>
        <Field label="Slug (URL)" htmlFor="p-slug" hint={`/products/${v.slug || "..."}`}>
          <Input
            id="p-slug"
            required
            value={v.slug}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", e.target.value.toLowerCase());
            }}
            onBlur={() => set("slug", slugify(v.slug))}
          />
        </Field>
        <Field label="Ангилал" htmlFor="p-category">
          <Select id="p-category" value={v.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value || null)}>
            <option value="">— Ангилалгүй —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Төрөл" htmlFor="p-kind" hint={v.kind === "plate" ? "Хэрэглэгч бичвэр, лого оруулж захиална" : undefined}>
          <Select
            id="p-kind"
            value={v.kind}
            onChange={(e) => {
              const kind = e.target.value as ProductFormValues["kind"];
              setV((s) => ({ ...s, kind, customization: kind === "plate" ? (s.customization ?? DEFAULT_PLATE) : s.customization }));
            }}
          >
            <option value="standard">Энгийн бараа</option>
            <option value="plate">Дугаар / тохируулгатай</option>
          </Select>
        </Field>

        {v.kind === "plate" ? (
          <div className="grid gap-4 rounded bg-muted p-4 sm:grid-cols-3 md:col-span-2">
            <Field label="Үндсэн бичвэр (тэмдэгт)" htmlFor="p-main">
              <Input
                id="p-main"
                type="number"
                min={1}
                max={40}
                value={v.customization?.mainMax ?? DEFAULT_PLATE.mainMax}
                onChange={(e) => set("customization", { ...(v.customization ?? DEFAULT_PLATE), mainMax: Number(e.target.value) })}
              />
            </Field>
            <Field label="Дэд бичвэр (тэмдэгт)" htmlFor="p-sub" hint="0 бол дэд бичвэргүй">
              <Input
                id="p-sub"
                type="number"
                min={0}
                max={60}
                value={v.customization?.subMax ?? DEFAULT_PLATE.subMax}
                onChange={(e) => set("customization", { ...(v.customization ?? DEFAULT_PLATE), subMax: Number(e.target.value) })}
              />
            </Field>
            <Check
              label="Лого оруулах боломжтой"
              checked={v.customization?.logo ?? DEFAULT_PLATE.logo}
              onChange={(logo) => set("customization", { ...(v.customization ?? DEFAULT_PLATE), logo })}
            />
          </div>
        ) : null}

        <Field label="Богино тайлбар" htmlFor="p-short" className="md:col-span-2" hint="Жагсаалт, хайлтын үр дүнд харагдана">
          <Textarea id="p-short" rows={2} maxLength={300} value={v.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} />
        </Field>
        <Field
          label="Дэлгэрэнгүй тайлбар (HTML)"
          htmlFor="p-desc"
          className="md:col-span-2"
          hint="Зөвшөөрөгдөх: <p> <h2> <h3> <strong> <em> <ul> <ol> <li> <a> <img> <blockquote> <br>. Бусад нь хадгалахад хасагдана."
        >
          <Textarea id="p-desc" rows={10} className="font-mono text-sm" value={v.descriptionHtml} onChange={(e) => set("descriptionHtml", e.target.value)} />
        </Field>
      </section>

      <section className="flex flex-col gap-3 rounded border p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Үзүүлэлт</h2>
          <Button type="button" size="sm" variant="secondary" onClick={() => set("specs", [...v.specs, { label: "", value: "" }])}>
            <Plus aria-hidden /> Мөр нэмэх
          </Button>
        </div>
        {v.specs.length === 0 ? <p className="text-sm text-muted-foreground">Материал, хэмжээ, жин гэх мэт үзүүлэлт нэмнэ үү.</p> : null}
        {v.specs.map((s, i) => (
          <div key={i} className="flex gap-2">
            <Input
              aria-label="Нэр"
              placeholder="Материал"
              className="w-1/3"
              value={s.label}
              onChange={(e) => set("specs", v.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
            />
            <Input
              aria-label="Утга"
              placeholder="Зэвэрдэггүй ган"
              value={s.value}
              onChange={(e) => set("specs", v.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
            />
            <Button type="button" size="icon" variant="ghost" aria-label="Мөр устгах" onClick={() => set("specs", v.specs.filter((_, j) => j !== i))}>
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
      </section>

      <section className="grid gap-4 rounded border p-5 md:grid-cols-2">
        <h2 className="text-lg font-semibold md:col-span-2">Борлуулалт</h2>
        <Field label="Багцын тайлбар" htmlFor="p-bundle" hint="Жишээ: Нэг иж бүрдэлд 4 ширхэг">
          <Input id="p-bundle" maxLength={200} value={v.bundleNote} onChange={(e) => set("bundleNote", e.target.value)} />
        </Field>
        <Field label="Хийгдэх хугацаа (хоног)" htmlFor="p-lead" hint="Захиалгаар хийдэг бол. Хоосон = бэлэн бараа">
          <Input
            id="p-lead"
            type="number"
            min={0}
            max={365}
            value={v.leadTimeDays ?? ""}
            onChange={(e) => set("leadTimeDays", e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>
        <div className="flex flex-wrap gap-x-8 gap-y-3 md:col-span-2">
          <Check label="Идэвхтэй (дэлгүүрт харагдана)" checked={v.isActive} onChange={(x) => set("isActive", x)} />
          <Check label="Онцлох" checked={v.isFeatured} onChange={(x) => set("isFeatured", x)} />
          <Check label="Буцаах боломжтой" checked={v.isReturnable} onChange={(x) => set("isReturnable", x)} />
        </div>
      </section>

      {bottom}

      <div className={create ? "sticky bottom-0 z-10 -mx-1 flex items-center gap-3 border-t bg-background px-1 py-3" : "flex gap-2"}>
        <Button type="submit" disabled={busy}>{busy ? "Хадгалж байна…" : v.id ? "Хадгалах" : create ? "Бараа нэмэх" : "Бараа үүсгэх"}</Button>
        {create ? <span className="text-sm text-muted-foreground">Зураг, variant, шошго бүгд хамт хадгалагдана.</span> : null}
      </div>
    </form>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
      <input type="checkbox" className="size-4 accent-foreground" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
