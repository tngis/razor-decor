"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import { useState } from "react";
import { ProductThumb } from "@/features/admin/products/product-thumb";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Checkbox } from "@/features/admin/ui/checkbox";
import { ChoiceGroup } from "@/features/admin/ui/choice-group";
import { useDrawer } from "@/features/admin/ui/form-parts";
import { InfoTip } from "@/features/admin/ui/info-tip";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { discountPercent } from "../../types";
import { toUbInput, type OtherEvent, type PickerProduct } from "../schema";
import { AddProductsDrawer } from "./add-products-drawer";
import { DiscountInput } from "./discount-input";
import { discountSpan, isDiscount, itemProblem, moneySpan, periodLabel, pricedVariants, priceChange, type DraftItem } from "./model";
import type { Studio } from "./use-studio";

/** Product · discount · variants · new price · remove, from `md` up. */
const GRID = "md:grid md:grid-cols-[minmax(0,1fr)_10.5rem_8.5rem_10rem_2.25rem] md:items-center md:gap-x-3 md:gap-y-0";

const SCOPES = [
  { value: "all", label: "Бүх хувилбар", hint: "Дараа нэмэгдэх нь ч орно" },
  { value: "variants", label: "Сонгосон хувилбар", hint: "Зөвхөн тэмдэглэсэн нь" },
] as const;

/** 2. Which products get cheaper, and by how much. */
export function StepProducts({ studio }: { studio: Studio }) {
  const { draft, errors, byId, products, overlapping, patch } = studio;
  const { items } = draft;
  const drawer = useDrawer();
  const [open, setOpen] = useState<string | null>(null);
  const span = discountSpan(items, byId);

  const setItem = (productId: string, next: Partial<DraftItem>) => patch({ items: items.map((i) => (i.productId === productId ? { ...i, ...next } : i)) });
  // The field over the column says what every product has, and is empty when they differ.
  const [first] = items;
  const same = items.length > 0 && items.every((i) => i.value === first.value && i.discountType === first.discountType);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex min-w-0 flex-1 basis-60 items-center gap-1.5 text-sm">
          <span className="font-medium tabular-nums">{items.length ? `${items.length} бараа${span ? ` · хямдрал ${span}` : ""}` : "Бараа сонгоогүй"}</span>
          <InfoTip label="Үнэ хэрхэн бодогдох вэ">Хувь нь үндсэн үнээс бодогдоно. Эцсийн үнэ 1₮-өөс багагүй, үндсэн үнээс бага байх ёстой; хямдралууд нэмэгдэхгүй.</InfoTip>
        </p>
        {items.length ? (
          <>
            <Button type="button" variant="ghost" className="px-3 text-muted-foreground" onClick={() => patch({ items: [] })}>
              Бүгдийг хасах
            </Button>
            <Button type="button" variant="secondary" onClick={() => drawer.show()}>
              <Plus />
              Бараа нэмэх
            </Button>
          </>
        ) : null}
      </div>
      {errors.items ? <p className="text-sm text-danger">{errors.items}</p> : null}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-12 text-center">
          <p className="text-pretty text-sm text-muted-foreground">Хямдрах бараа хараахан сонгоогүй байна.</p>
          <Button type="button" onClick={() => drawer.show()}>
            <Plus />
            Бараа нэмэх
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl bg-card p-1.5">
          <div className={cn(GRID, "flex items-center justify-between gap-3 rounded-xl bg-secondary/50 px-2.5 py-2 text-xs text-muted-foreground")}>
            <span className="flex shrink-0 justify-between gap-3 font-medium md:min-w-0">
              <span className="max-md:hidden">Бараа</span>
              <span aria-hidden>Бүх бараанд</span>
            </span>
            <DiscountInput
              label="Бүх бараанд"
              value={same ? { discountType: first.discountType, value: first.value } : { discountType: "percent", value: "" }}
              onChange={(d) => patch({ items: items.map((i) => ({ ...i, ...d })) })}
              className="max-md:w-40"
            />
            <span className="font-medium max-md:hidden">Хувилбар</span>
            <span className="font-medium max-md:hidden">Шинэ үнэ</span>
          </div>

          <ul aria-label="Хямдрах бараа" className="space-y-0.5 pt-0.5">
            {items.map((item) => {
              const p = byId.get(item.productId);
              return p ? (
                <ItemRow
                  key={item.productId}
                  item={item}
                  product={p}
                  alsoIn={overlapping.get(item.productId)}
                  open={open === item.productId}
                  onToggle={() => setOpen(open === item.productId ? null : item.productId)}
                  onChange={(next) => setItem(item.productId, next)}
                  onRemove={() => patch({ items: items.filter((i) => i !== item) })}
                />
              ) : (
                <li key={item.productId} className="flex items-center justify-between gap-3 rounded-xl bg-danger/10 py-1.5 pl-2.5 pr-2 text-sm text-danger">
                  Каталогоос устсан бараа
                  <Button type="button" variant="ghost" size="sm" onClick={() => patch({ items: items.filter((i) => i !== item) })}>
                    Хасах
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {drawer.key ? <AddProductsDrawer key={drawer.key} open={drawer.open} onClose={drawer.hide} products={products} items={items} onApply={(next) => patch({ items: next })} /> : null}
    </section>
  );
}

function ItemRow({
  item,
  product: p,
  alsoIn,
  open,
  onToggle,
  onChange,
  onRemove,
}: {
  item: DraftItem;
  product: PickerProduct;
  /** Other events it is in at the same time. */
  alsoIn: OtherEvent[] | undefined;
  open: boolean;
  onToggle: () => void;
  onChange: (next: Partial<DraftItem>) => void;
  onRemove: () => void;
}) {
  const problem = itemProblem(item);
  const change = priceChange(item, p);
  const errorId = `item-${p.id}-error`;
  const panelId = `item-${p.id}-variants`;
  const count = p.variants.length;

  return (
    <li className={cn("rounded-xl", problem ? "bg-danger/10" : open && "bg-secondary/40")}>
      {/* On a phone: the name, the price under it, then the two fields side by side. */}
      <div className={cn("relative grid grid-cols-2 gap-2 px-2.5 py-3 md:py-2", GRID)}>
        <div className="flex min-w-0 items-center gap-3 max-md:col-span-2 max-md:pr-11">
          <ProductThumb url={p.imageUrl} className="size-10" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{p.name}</p>
            {problem ? (
              <p id={errorId} className="text-xs text-danger">
                {problem}
              </p>
            ) : alsoIn ? (
              <p className="text-xs tabular-nums text-warning">Давхцсан: {alsoIn.map((o) => `«${o.name}» ${periodLabel(toUbInput(o.startsAt), toUbInput(o.endsAt))}`).join(", ")}</p>
            ) : p.isActive ? null : (
              <p className="text-xs text-warning">Дэлгүүрт идэвхгүй</p>
            )}
          </div>
        </div>

        <DiscountInput
          label={p.name}
          value={item}
          onChange={onChange}
          invalid={!isDiscount(item.discountType, item.value)}
          describedBy={problem ? errorId : undefined}
          className="max-md:order-2"
        />

        {count > 1 || item.scope === "variants" ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={onToggle}
            className="field-edge flex h-11 w-full items-center justify-between gap-2 rounded-md bg-secondary px-3 text-left text-sm max-md:order-3 md:h-10"
          >
            <span className="truncate tabular-nums">
              <span className="sr-only">{p.name}: </span>
              {item.scope === "all" ? `Бүх ${count}` : `${item.variantIds.length} / ${count}`}
              <span className="md:sr-only"> хувилбар</span>
            </span>
            <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
          </button>
        ) : (
          <span className="text-sm text-muted-foreground max-md:order-3 max-md:self-center max-md:px-1">{count ? "1 хувилбар" : "Хувилбаргүй"}</span>
        )}

        <p className="text-sm tabular-nums max-md:order-1 max-md:col-span-2">
          {change ? (
            <>
              <span className="font-medium">{moneySpan(change.after)}</span> <s className="text-xs text-muted-foreground md:block">{moneySpan(change.before)}</s>
            </>
          ) : problem ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <span className="text-warning">Үнэ буурахгүй</span>
          )}
        </p>

        <Button type="button" variant="ghost" size="icon" aria-label={`Хасах: ${p.name}`} onClick={onRemove} className="rounded-full text-muted-foreground max-md:absolute max-md:right-1 max-md:top-1 md:size-9">
          <X />
        </Button>
      </div>

      {open ? (
        <div id={panelId} className="space-y-3 px-2.5 pb-3 pt-1">
          <ChoiceGroup label={`${p.name}: аль хувилбарт`} name={`scope-${p.id}`} options={SCOPES} value={item.scope} onChange={(scope) => onChange({ scope })} className="max-w-md" />
          <ul className="overflow-hidden rounded-lg bg-page text-sm">
            {pricedVariants(item, p).map((v) => (
              <li key={v.id} className="even:bg-muted/40">
                <label className={cn("flex min-h-11 items-center gap-3 px-3 py-2 md:min-h-9", item.scope === "variants" && "cursor-pointer", !v.on && "text-muted-foreground")}>
                  {item.scope === "variants" ? (
                    <Checkbox
                      checked={v.on}
                      onChange={() => onChange({ variantIds: v.on ? item.variantIds.filter((id) => id !== v.id) : [...item.variantIds, v.id] })}
                      aria-label={`${v.label}, ${v.sku}`}
                    />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    {v.label} <span className="font-mono text-xs text-muted-foreground">{v.sku}</span>
                    {v.isActive ? null : <Badge className="ml-1.5">Идэвхгүй</Badge>}
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {v.sale !== null ? (
                      <>
                        <span className="font-medium">{formatMNT(v.sale)}</span>{" "}
                        <span className="text-xs text-muted-foreground">
                          <s>{formatMNT(v.price)}</s> −{discountPercent(v.price, v.sale)}%
                        </span>
                      </>
                    ) : (
                      <>
                        {formatMNT(v.price)}
                        {v.on && !problem ? <span className="block text-xs text-warning">Буурахгүй</span> : null}
                      </>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}
