"use client";

import { AlertTriangle, ImagePlus, Plus, Search, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { deleteSaleEvent, saveSaleEvent } from "./actions";
import {
  fromUbInput,
  previewSalePrice,
  saleEventSchema,
  type OtherEvent,
  type PickerProduct,
  type SaleEventInput,
  type SaleItemInput,
} from "./schema";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type Errors = Partial<Record<"name" | "description" | "bannerUrl" | "startsAt" | "endsAt" | "priority" | "items", string>>;

function discountPercent(price: number, sale: number) {
  return Math.floor(((price - sale) / price) * 100);
}

export function SaleEventForm({
  initial,
  products,
  others,
  orderLines = 0,
}: {
  initial: SaleEventInput;
  products: PickerProduct[];
  others: OtherEvent[];
  /** order lines already priced by this event */
  orderLines?: number;
}) {
  const router = useRouter();
  const [v, setV] = useState<SaleEventInput>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const set = <K extends keyof SaleEventInput>(k: K, value: SaleEventInput[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const setItem = (productId: string, patch: Partial<SaleItemInput>) => {
    setV((p) => ({ ...p, items: p.items.map((i) => (i.productId === productId ? { ...i, ...patch } : i)) }));
    setItemErrors((e) => ({ ...e, [productId]: "" }));
  };
  const addItem = (productId: string) => {
    setV((p) =>
      p.items.some((i) => i.productId === productId)
        ? p
        : { ...p, items: [...p.items, { productId, scope: "all", variantIds: [], discountType: "percent", value: 10 }] },
    );
    setErrors((e) => ({ ...e, items: undefined }));
  };
  const removeItem = (productId: string) => setV((p) => ({ ...p, items: p.items.filter((i) => i.productId !== productId) }));

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const taken = new Set(v.items.map((i) => i.productId));
    return products
      .filter((p) => !taken.has(p.id))
      .filter((p) => p.name.toLowerCase().includes(q) || p.variants.some((x) => x.sku.toLowerCase().includes(q)))
      .slice(0, 12);
  }, [query, products, v.items]);

  // Overlap warnings: another active event whose window overlaps ours and that targets the same variant.
  const conflicts = useMemo(() => {
    const s = fromUbInput(v.startsAt);
    const e = fromUbInput(v.endsAt);
    if (!s || !e) return [];
    const out: { product: string; event: OtherEvent }[] = [];
    for (const o of others) {
      if (!(Date.parse(o.startsAt) < Date.parse(e) && Date.parse(s) < Date.parse(o.endsAt))) continue;
      const oProducts = new Set(o.productIds);
      const oVariants = new Set(o.variantIds);
      for (const item of v.items) {
        const p = byId.get(item.productId);
        if (!p) continue;
        const mine = item.scope === "all" ? p.variants.map((x) => x.id) : item.variantIds;
        if (oProducts.has(p.id) || mine.some((id) => oVariants.has(id))) out.push({ product: p.name, event: o });
      }
    }
    return out;
  }, [v.startsAt, v.endsAt, v.items, others, byId]);

  async function onFile(file: File) {
    if (!IMAGE_TYPES.includes(file.type)) return toast.error("JPG, PNG, WEBP, AVIF зураг оруулна уу");
    if (file.size > MAX_IMAGE_BYTES) return toast.error("Зураг 8MB-аас ихгүй байна");
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `sales/${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();
      const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      set("bannerUrl", supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      console.error(e);
      toast.error("Зураг хуулахад алдаа гарлаа");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = saleEventSchema.safeParse(v);
    if (!parsed.success) {
      const next: Errors = {};
      const nextItems: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const [k, idx] = issue.path;
        if (k === "items" && typeof idx === "number") {
          const pid = v.items[idx]?.productId;
          if (pid) nextItems[pid] ??= issue.message;
        } else {
          next[k as keyof Errors] ??= issue.message;
        }
      }
      setErrors(next);
      setItemErrors(nextItems);
      toast.error("Бөглөсөн мэдээллээ шалгана уу");
      return;
    }
    start(async () => {
      const r = await saveSaleEvent(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Хадгаллаа");
      router.push(`/admin/promotions/${r.id}`);
      router.refresh();
    });
  }

  function remove() {
    if (!v.id) return;
    const msg = orderLines
      ? "Энэ арга хэмжээгээр захиалга хийгдсэн тул устгахгүй, идэвхгүй болгоно. Үргэлжлүүлэх үү?"
      : "Энэ арга хэмжээг устгах уу?";
    if (!confirm(msg)) return;
    const id = v.id;
    start(async () => {
      const r = await deleteSaleEvent(id);
      if ("error" in r) return void toast.error(r.error);
      toast.success(r.deactivated ? "Захиалгад ашиглагдсан тул идэвхгүй болголоо" : "Устгалаа");
      router.push("/admin/promotions");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-8" noValidate>
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Field label="Нэр" htmlFor="name" error={errors.name}>
            <Input id="name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={80} placeholder="Жишээ: Шинэ жилийн хямдрал" aria-invalid={!!errors.name} />
          </Field>
          <Field label="Тайлбар" htmlFor="description" error={errors.description} hint="/sale хуудсанд харагдана">
            <Textarea id="description" value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={500} rows={3} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Эхлэх (УБ цаг)" htmlFor="startsAt" error={errors.startsAt}>
              <Input id="startsAt" type="datetime-local" value={v.startsAt} onChange={(e) => set("startsAt", e.target.value)} aria-invalid={!!errors.startsAt} />
            </Field>
            <Field label="Дуусах (УБ цаг)" htmlFor="endsAt" error={errors.endsAt}>
              <Input id="endsAt" type="datetime-local" value={v.endsAt} onChange={(e) => set("endsAt", e.target.value)} aria-invalid={!!errors.endsAt} />
            </Field>
          </div>
          <Field
            label="Эрэмбэ"
            htmlFor="priority"
            error={errors.priority}
            hint="Нэг бараа хоёр арга хэмжээнд орвол хамгийн хямд үнэ үйлчилнэ; үнэ тэнцүү бол эрэмбэ өндөр нь."
          >
            <Input
              id="priority"
              type="number"
              inputMode="numeric"
              value={Number.isFinite(v.priority) ? v.priority : 0}
              onChange={(e) => set("priority", Math.trunc(Number(e.target.value) || 0))}
              className="max-w-32"
            />
          </Field>
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-5 accent-foreground" />
            Идэвхтэй (хугацаа болмогц дэлгүүрт үйлчилнэ)
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Баннер зураг</span>
          {v.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.bannerUrl} alt="" className="aspect-[3/1] w-full rounded border object-cover" />
          ) : (
            <div className="flex aspect-[3/1] w-full items-center justify-center rounded border border-dashed text-sm text-muted-foreground">Баннергүй</div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              className="sr-only"
              id="sale-banner"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
              }}
            />
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <ImagePlus /> {uploading ? "Хуулж байна…" : v.bannerUrl ? "Зураг солих" : "Зураг оруулах"}
            </Button>
            {v.bannerUrl ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => set("bannerUrl", "")}>
                <X /> Хасах
              </Button>
            ) : null}
          </div>
          <p className="text-[13px] text-muted-foreground">3:1 харьцаатай, 1800px орчим өргөнтэй. JPG/PNG/WEBP · 8MB хүртэл.</p>
          {errors.bannerUrl ? <p className="text-sm text-danger">{errors.bannerUrl}</p> : null}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Бараа ба хямдрал</h2>
            <p className="text-sm text-muted-foreground">
              “Бүх хувилбар” сонговол дараа нэмэгдэх хувилбарт ч үйлчилнэ. Эцсийн үнэ ₮1-ээс багагүй, үндсэн үнээс бага байх ёстой.
            </p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Бараа хайх"
            placeholder="Бараа нэр эсвэл SKU-аар хайж нэмэх…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
          {results.length ? (
            <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded border bg-background shadow-lg">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
                    onClick={() => {
                      addItem(p.id);
                      setQuery("");
                    }}
                  >
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" className="size-9 rounded object-cover" />
                    ) : (
                      <span className="size-9 rounded bg-muted" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {p.variants.length} хувилбар{!p.isActive ? " · идэвхгүй" : ""}
                        {p.kind === "plate" ? " · дугаар" : ""}
                      </span>
                    </span>
                    <Plus className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : query.trim() ? (
            <p className="mt-1 text-sm text-muted-foreground">Олдсонгүй</p>
          ) : null}
        </div>
        {errors.items ? <p className="text-sm text-danger">{errors.items}</p> : null}

        {conflicts.length ? (
          <div className="flex gap-3 rounded border border-warning/40 bg-warning/10 p-4 text-sm" role="status">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
            <div className="flex flex-col gap-1">
              <span className="font-semibold">Хугацаа давхцаж буй өөр идэвхтэй арга хэмжээнд орсон бараа байна</span>
              <ul className="list-disc pl-4">
                {conflicts.map((c, i) => (
                  <li key={`${c.event.id}-${i}`}>
                    {c.product} — “{c.event.name}” ({formatDateTime(c.event.startsAt)} – {formatDateTime(c.event.endsAt)})
                  </li>
                ))}
              </ul>
              <span className="text-muted-foreground">Давхцсан үед хамгийн хямд үнэ (тэнцүү бол эрэмбэ өндөр нь) үйлчилнэ. Хямдрал нэмэгдэхгүй.</span>
            </div>
          </div>
        ) : null}

        {v.items.length ? (
          <ul className="flex flex-col gap-4">
            {v.items.map((item) => {
              const p = byId.get(item.productId);
              if (!p) {
                return (
                  <li key={item.productId} className="flex items-center justify-between rounded border p-4 text-sm">
                    <span className="text-muted-foreground">Устсан бараа</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(item.productId)}>
                      <Trash2 /> Хасах
                    </Button>
                  </li>
                );
              }
              const targeted = p.variants.filter((x) => (item.scope === "all" ? x.isActive : item.variantIds.includes(x.id)));
              return (
                <li key={item.productId} className="flex flex-col gap-3 rounded border p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" className="size-12 rounded object-cover" />
                    ) : (
                      <span className="size-12 rounded bg-muted" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold">{p.name}</span>
                      {!p.isActive ? (
                        <Badge tone="neutral" className="ml-2">
                          Идэвхгүй бараа
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        aria-label="Хямдралын төрөл"
                        value={item.discountType}
                        onChange={(e) => setItem(item.productId, { discountType: e.target.value as "percent" | "fixed" })}
                        className="w-auto"
                      >
                        <option value="percent">Хувиар (%)</option>
                        <option value="fixed">Дүнгээр (₮)</option>
                      </Select>
                      <Input
                        aria-label="Хямдралын хэмжээ"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={item.discountType === "percent" ? 90 : undefined}
                        value={Number.isFinite(item.value) ? item.value : ""}
                        onChange={(e) => setItem(item.productId, { value: Math.trunc(Number(e.target.value)) })}
                        className="w-28"
                      />
                      <Button type="button" variant="ghost" size="sm" aria-label={`${p.name} хасах`} onClick={() => removeItem(item.productId)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`scope-${item.productId}`}
                        checked={item.scope === "all"}
                        onChange={() => setItem(item.productId, { scope: "all", variantIds: [] })}
                        className="accent-foreground"
                      />
                      Бүх хувилбар
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`scope-${item.productId}`}
                        checked={item.scope === "variants"}
                        onChange={() => setItem(item.productId, { scope: "variants" })}
                        className="accent-foreground"
                      />
                      Сонгосон хувилбарууд
                    </label>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr>
                          {item.scope === "variants" ? <th className="w-8 py-1" /> : null}
                          <th className="py-1 pr-3 font-medium">Хувилбар</th>
                          <th className="py-1 pr-3 font-medium">SKU</th>
                          <th className="py-1 pr-3 text-right font-medium">Үндсэн үнэ</th>
                          <th className="py-1 text-right font-medium">Хямдралтай үнэ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {p.variants.map((x) => {
                          const on = item.scope === "all" ? x.isActive : item.variantIds.includes(x.id);
                          const sp = on && Number.isFinite(item.value) ? previewSalePrice(x.price, item.discountType, item.value) : null;
                          return (
                            <tr key={x.id} className={cn(!on && "text-muted-foreground")}>
                              {item.scope === "variants" ? (
                                <td className="py-1.5">
                                  <input
                                    type="checkbox"
                                    aria-label={`${x.label} сонгох`}
                                    checked={item.variantIds.includes(x.id)}
                                    onChange={(e) =>
                                      setItem(item.productId, {
                                        variantIds: e.target.checked
                                          ? [...item.variantIds, x.id]
                                          : item.variantIds.filter((id) => id !== x.id),
                                      })
                                    }
                                    className="size-4 accent-foreground"
                                  />
                                </td>
                              ) : null}
                              <td className="py-1.5 pr-3">
                                {x.label}
                                {!x.isActive ? <span className="ml-1 text-xs">(идэвхгүй)</span> : null}
                              </td>
                              <td className="py-1.5 pr-3 font-mono text-xs">{x.sku}</td>
                              <td className="py-1.5 pr-3 text-right">{formatMNT(x.price)}</td>
                              <td className="py-1.5 text-right">
                                {!on ? (
                                  "—"
                                ) : sp != null ? (
                                  <span className="font-semibold text-danger">
                                    {formatMNT(sp)} <span className="text-xs font-normal">(−{discountPercent(x.price, sp)}%)</span>
                                  </span>
                                ) : (
                                  <span className="text-warning">Үйлчлэхгүй</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {targeted.length && targeted.every((x) => previewSalePrice(x.price, item.discountType, item.value) == null) ? (
                    <p className="text-sm text-warning">Энэ хямдрал аль ч хувилбарын үнийг бууруулахгүй байна.</p>
                  ) : null}
                  {itemErrors[item.productId] ? <p className="text-sm text-danger">{itemErrors[item.productId]}</p> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded bg-muted p-6 text-center text-sm text-muted-foreground">Бараа нэмээгүй байна. Дээрх хайлтаар нэмнэ үү.</p>
        )}
        <p className="text-xs text-muted-foreground">
          Энэ хүснэгт нь урьдчилсан тооцоо. Дэлгүүр болон захиалга дээрх үнийг өгөгдлийн сангийн нэг функц тооцдог.
        </p>
      </section>

      <div className="flex flex-wrap gap-3 border-t pt-4">
        <Button type="submit" disabled={pending || uploading}>
          {pending ? "Хадгалж байна…" : "Хадгалах"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.push("/admin/promotions")}>
          Болих
        </Button>
        {v.id ? (
          <Button type="button" variant="ghost" className="ml-auto text-danger" disabled={pending} onClick={remove}>
            {orderLines ? "Идэвхгүй болгох" : "Устгах"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
