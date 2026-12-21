"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { updateVariantPrices } from "./actions";
import type { RowProduct } from "./stock";
import { EMPTY_FILTER, filterVariants, VariantFilter, type VariantFilterValue } from "./variant-filter";

type Draft = { price: string; compareAt: string };

/**
 * The operator's one-minute job (vonscent `quick-price-dialog`): reprice from
 * the row instead of the full edit page, and keep the list's filters. Only the
 * variants that changed are sent.
 */
export function PriceDialog({
  open,
  onOpenChange,
  product,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: RowProduct;
}) {
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<VariantFilterValue>(EMPTY_FILTER);
  // Seeded once per opening (the dialog mounts only while open), so a
  // background refresh can't overwrite what is being typed.
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      product.variants.map((v) => [v.id, { price: String(v.price), compareAt: v.compareAtPrice == null ? "" : String(v.compareAtPrice) }]),
    ),
  );

  const errors = Object.fromEntries(
    product.variants.map((v) => {
      const d = drafts[v.id];
      const price = Number(d.price);
      const compare = d.compareAt.trim() === "" ? null : Number(d.compareAt);
      let error: string | null = null;
      if (d.price.trim() === "" || !Number.isInteger(price) || price < 0) error = "Үнэ буруу";
      else if (compare != null && (!Number.isInteger(compare) || compare <= price)) error = "Хуучин үнэ одоогийнхоос их байна";
      return [v.id, error];
    }),
  );

  const changed = product.variants.filter((v) => {
    const d = drafts[v.id];
    const compare = d.compareAt.trim() === "" ? null : Number(d.compareAt);
    return Number(d.price) !== v.price || compare !== v.compareAtPrice;
  });

  async function save() {
    const bad = product.variants.filter((v) => errors[v.id]);
    if (bad.length) {
      setMsg(`${bad.length} variant-ийн үнэ буруу байна.`);
      return;
    }
    if (!changed.length) {
      onOpenChange(false);
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const r = await updateVariantPrices({
        productId: product.id,
        prices: changed.map((v) => ({
          id: v.id,
          price: Number(drafts[v.id].price),
          compareAtPrice: drafts[v.id].compareAt.trim() === "" ? null : Number(drafts[v.id].compareAt),
        })),
      });
      if ("error" in r) {
        // The server's reason, not a content-free «Алдаа гарлаа».
        setMsg(`Хадгалж чадсангүй: ${r.error}`);
        return;
      }
      // Live for customers the moment it lands, so say so.
      toast.success(
        product.isActive
          ? `«${product.name}» ${changed.length} variant-ийн үнэ хадгалагдлаа. Сайтад шууд харагдана.`
          : `«${product.name}» хадгалагдлаа. Бараа нуугдсан тул сайтад харагдахгүй.`,
      );
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  const rows = filterVariants(product.variants, filter);

  return (
    <Sheet open={open} onOpenChange={busy ? () => {} : onOpenChange}>
      <SheetContent side="responsive" title="Үнэ засах">
        <div className="flex flex-col gap-4 p-5">
          <div>
            <p className="font-semibold">{product.name}</p>
            <p className="text-sm text-muted-foreground">Хуучин үнэ — дэлгүүрт зурж харуулна. Хоосон бол харагдахгүй.</p>
          </div>

          {product.variants.length > 1 ? (
            <VariantFilter
              variants={product.variants}
              optionNames={product.optionNames}
              value={filter}
              onChange={setFilter}
              showStock={false}
            />
          ) : null}

          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-xs">
                <tr>
                  <th className="px-3 py-2 font-semibold">Variant</th>
                  <th className="w-32 px-2 py-2 font-semibold">Үнэ (₮)</th>
                  <th className="w-32 px-2 py-2 font-semibold">Хуучин үнэ</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((v) => {
                  const d = drafts[v.id];
                  const err = errors[v.id];
                  const set = (patch: Partial<Draft>) => setDrafts((all) => ({ ...all, [v.id]: { ...all[v.id], ...patch } }));
                  return (
                    <tr key={v.id} className={cn(!v.isActive && "text-muted-foreground")}>
                      <td className="px-3 py-2">
                        <span className="block font-medium">{v.label}</span>
                        <span className="block font-mono text-xs text-muted-foreground">{v.sku}</span>
                        {err ? <span className="block text-xs text-danger">{err}</span> : null}
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={100}
                          value={d.price}
                          onChange={(e) => set({ price: e.target.value })}
                          aria-label={`${v.label} үнэ`}
                          aria-invalid={err === "Үнэ буруу" || undefined}
                          className="h-9 px-2 text-sm tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={100}
                          value={d.compareAt}
                          onChange={(e) => set({ compareAt: e.target.value })}
                          placeholder="—"
                          aria-label={`${v.label} хуучин үнэ`}
                          aria-invalid={(err && err !== "Үнэ буруу") || undefined}
                          className="h-9 px-2 text-sm tabular-nums"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length ? <p className="p-4 text-center text-sm text-muted-foreground">Тохирох variant алга</p> : null}
          </div>

          {msg ? (
            <p role="alert" className="rounded-md bg-muted px-3 py-2 text-sm">
              {msg}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            {changed.length ? <span className="mr-auto text-sm text-muted-foreground">{changed.length} өөрчлөлт</span> : null}
            <Button variant="secondary" disabled={busy} onClick={() => onOpenChange(false)}>
              Болих
            </Button>
            <Button disabled={busy} onClick={() => void save()}>
              {busy ? "Хадгалж байна…" : "Хадгалах"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
