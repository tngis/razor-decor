"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { focusInvalid } from "@/features/admin/ui/form-parts";
import { Input } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { cn } from "@/lib/utils";
import { updateVariantPrices } from "./actions";
import type { RowProduct } from "./stock";
import { EMPTY_FILTER, filterVariants, VariantFilter, type VariantFilterValue } from "./variant-filter";

type Draft = { price: string; compareAt: string };

/** What is wrong with a row: `at` says which of its two fields turns red. */
function problem(d: Draft): { at: "price" | "compareAt"; text: string } | null {
  const price = Number(d.price);
  if (d.price.trim() === "" || !Number.isInteger(price) || price < 0) return { at: "price", text: "Үнэ буруу байна" };
  if (d.compareAt.trim() === "") return null;
  const compare = Number(d.compareAt);
  return Number.isInteger(compare) && compare > price ? null : { at: "compareAt", text: "Хуучин үнэ одоогийнхоос их байна" };
}

/**
 * The operator's one-minute job: a new price from the row instead of the whole
 * edit page, keeping the list's filters. Only the variants that changed are sent.
 */
export function PriceDialog({ open, onOpenChange, product }: { open: boolean; onOpenChange: (open: boolean) => void; product: RowProduct }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<VariantFilterValue>(EMPTY_FILTER);
  // Filled in once per opening (the dialog mounts only while open), so a
  // background refresh cannot overwrite what is being typed.
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(product.variants.map((v) => [v.id, { price: String(v.price), compareAt: v.compareAtPrice === null ? "" : String(v.compareAtPrice) }])),
  );
  const compareOf = (d: Draft) => (d.compareAt.trim() === "" ? null : Number(d.compareAt));
  const changed = product.variants.filter((v) => Number(drafts[v.id].price) !== v.price || compareOf(drafts[v.id]) !== v.compareAtPrice);
  const wrong = product.variants.filter((v) => problem(drafts[v.id]));
  const rows = filterVariants(product.variants, filter);

  function save() {
    if (wrong.length) {
      // A row the filter hides cannot be corrected.
      if (!wrong.some((v) => rows.includes(v))) setFilter(EMPTY_FILTER);
      setError(`${wrong.map((v) => v.label).join(", ")}: үнээ шалгана уу.`);
      return focusInvalid("[role=dialog]");
    }
    if (!changed.length) return onOpenChange(false);
    setError("");
    start(async () => {
      const r = await updateVariantPrices({
        productId: product.id,
        prices: changed.map((v) => ({ id: v.id, price: Number(drafts[v.id].price), compareAtPrice: compareOf(drafts[v.id]) })),
      }).catch(offline);
      if ("error" in r) return setError(`Хадгалж чадсангүй: ${r.error}`);
      toast.success(
        product.isActive
          ? `«${product.name}»: ${changed.length} хувилбарын үнэ хадгалагдлаа. Шинэ үнэ сайтад шууд харагдана.`
          : `«${product.name}» хадгалагдлаа. Бараа нуугдсан тул сайтад харагдахгүй байна.`,
      );
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={pending ? undefined : onOpenChange}>
      <DialogContent
        title="Үнэ засах"
        description={product.name}
        className="sm:max-w-lg"
        footer={
          <>
            {changed.length ? <span className="mr-auto self-center text-sm text-muted-foreground">{changed.length} өөрчлөлт</span> : null}
            <Button variant="secondary" disabled={pending} onClick={() => onOpenChange(false)}>
              Болих
            </Button>
            <Button loading={pending} onClick={save}>
              Хадгалах
            </Button>
          </>
        }
      >
        {product.variants.length > 1 ? (
          <VariantFilter variants={product.variants} optionNames={product.optionNames} value={filter} onChange={setFilter} showStock={false} />
        ) : null}

        <div role="group" aria-label="Хувилбарын үнэ" className="space-y-2">
          <div aria-hidden className="grid grid-cols-[minmax(0,1fr)_6.5rem_6.5rem] gap-2 px-3 text-xs text-muted-foreground sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
            <span>Хувилбар</span>
            <span>Үнэ (₮)</span>
            <span>Хуучин үнэ</span>
          </div>
          {rows.map((v) => {
            const d = drafts[v.id];
            const bad = problem(d);
            const field = (key: keyof Draft, label: string, placeholder?: string) => (
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={100}
                value={d[key]}
                placeholder={placeholder}
                aria-label={`${v.label}: ${label}`}
                aria-invalid={bad?.at === key}
                onChange={(e) => {
                  setError("");
                  setDrafts((all) => ({ ...all, [v.id]: { ...all[v.id], [key]: e.target.value } }));
                }}
                className="bg-card px-2.5 tabular-nums"
              />
            );
            return (
              <div key={v.id} className={cn("rounded-md bg-muted/60 px-3 py-2", !v.isActive && "text-muted-foreground")}>
                <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_6.5rem] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
                  <span className="min-w-0">
                    <span className="block font-medium">{v.label}</span>
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {v.sku}
                      {v.isActive ? "" : " · идэвхгүй"}
                    </span>
                  </span>
                  {field("price", "үнэ")}
                  {field("compareAt", "хуучин үнэ", "—")}
                </div>
                {bad ? (
                  <p role="alert" className="mt-1 text-xs text-danger">
                    {bad.text}
                  </p>
                ) : null}
              </div>
            );
          })}
          {rows.length ? null : <p className="rounded-md bg-muted/60 p-4 text-center text-sm text-muted-foreground">Тохирох хувилбар алга</p>}
        </div>

        <p className="text-xs text-muted-foreground">Хуучин үнийг дэлгүүрт зурж харуулна. Хоосон бол харагдахгүй.</p>
        {error ? (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
