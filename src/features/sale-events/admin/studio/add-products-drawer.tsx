"use client";

import { Check, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ProductThumb } from "@/features/admin/products/product-thumb";
import { Button } from "@/features/admin/ui/button";
import { Checkbox } from "@/features/admin/ui/checkbox";
import { Dialog, DrawerContent } from "@/features/admin/ui/dialog";
import { Input } from "@/features/admin/ui/input";
import { Select } from "@/features/admin/ui/select";
import { cn } from "@/lib/utils";
import type { PickerProduct } from "../schema";
import { DiscountInput } from "./discount-input";
import { discountLabel, isDiscount, type DraftItem } from "./model";

const ALL = "all";
const NO_CATEGORY = "";

/** Search, tick any number of products, give them one discount. Those already in the event get it instead of their own. */
export function AddProductsDrawer({
  open,
  onClose,
  products,
  items,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  products: PickerProduct[];
  items: DraftItem[];
  onApply: (items: DraftItem[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [discount, setDiscount] = useState<Pick<DraftItem, "discountType" | "value">>({ discountType: "percent", value: "10" });

  const categories = useMemo(() => [...new Set(products.map((p) => p.category ?? NO_CATEGORY))].sort((a, b) => Number(!a) - Number(!b) || a.localeCompare(b, "mn")), [products]);
  const added = new Set(items.map((i) => i.productId));
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) =>
        (category === ALL || (p.category ?? NO_CATEGORY) === category) &&
        (!q || p.name.toLowerCase().includes(q) || p.variants.some((v) => v.sku.toLowerCase().includes(q))),
    );
  }, [products, query, category]);
  const allShown = shown.length > 0 && shown.every((p) => chosen.has(p.id));
  const valid = isDiscount(discount.discountType, discount.value);

  function toggle(ids: string[], on: boolean) {
    const next = new Set(chosen);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    setChosen(next);
  }

  function apply() {
    const changed = items.map((i) => (chosen.has(i.productId) ? { ...i, ...discount } : i));
    // In the order of the list, not of the clicks.
    const fresh = products.filter((p) => chosen.has(p.id) && !added.has(p.id));
    onApply([...changed, ...fresh.map((p): DraftItem => ({ productId: p.id, scope: "all", variantIds: [], ...discount }))]);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent
        title="Бараа нэмэх"
        description="Бараагаа сонгоод доор хямдралаа бичнэ. Бараа бүрийнхийг дараа нь тусад нь засаж болно."
        className="sm:max-w-lg"
        bodyClassName="px-3 pb-3"
        footer={
          <div className="w-full space-y-3 px-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <p role="status" className="font-medium tabular-nums">
                {chosen.size ? `${chosen.size} бараа сонгосон` : "Бараа сонгоогүй"}
              </p>
              {chosen.size ? (
                <button type="button" className="relative text-muted-foreground before:absolute before:-inset-3 hover:text-foreground" onClick={() => setChosen(new Set())}>
                  Цуцлах
                </button>
              ) : null}
            </div>
            <div className="flex gap-2">
              <DiscountInput label="Сонгосон бараанд" value={discount} onChange={setDiscount} invalid={!valid && discount.value !== ""} className="w-36 shrink-0" />
              <Button type="button" className="h-11 min-w-0 flex-1 px-3 md:h-10" disabled={!chosen.size || !valid} onClick={apply}>
                <Plus />
                <span className="truncate">
                  {!chosen.size ? "Бараа сонгоно уу" : !valid ? "Хямдралаа бичнэ үү" : `${chosen.size} бараанд ${discountLabel(discount.discountType, discount.value)}`}
                </span>
              </Button>
            </div>
          </div>
        }
      >
        <div className="sticky top-0 z-10 space-y-2 bg-card px-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label="Бараа хайх" placeholder="Барааны нэр эсвэл SKU" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
          </div>
          {categories.length > 1 ? (
            <Select
              aria-label="Ангилал"
              value={category}
              onValueChange={setCategory}
              options={[{ value: ALL, label: "Бүх ангилал" }, ...categories.map((c) => ({ value: c, label: c || "Ангилалгүй" }))]}
            />
          ) : null}
          <label className="flex w-fit cursor-pointer items-center gap-3 px-3 py-2 text-xs text-muted-foreground">
            <Checkbox checked={allShown} disabled={!shown.length} onChange={() => toggle(shown.map((p) => p.id), !allShown)} />
            <span className="tabular-nums">Бүгдийг сонгох · {shown.length} бараа</span>
          </label>
        </div>

        {shown.length ? (
          <ul aria-label="Бараанууд" className="space-y-0.5">
            {shown.map((p) => {
              const on = chosen.has(p.id);
              return (
                <li key={p.id}>
                  <label className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm", on ? "bg-secondary" : "hover:bg-secondary/50")}>
                    <Checkbox checked={on} onChange={() => toggle([p.id], !on)} />
                    <ProductThumb url={p.imageUrl} className="size-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {p.variants.length} хувилбар{p.isActive ? "" : " · дэлгүүрт идэвхгүй"}
                      </span>
                    </span>
                    {added.has(p.id) ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Check className="size-3.5" aria-hidden />
                        Нэмсэн
                      </span>
                    ) : null}
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">Илэрц олдсонгүй</p>
        )}
      </DrawerContent>
    </Dialog>
  );
}
