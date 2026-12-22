"use client";

import { Trash2 } from "lucide-react";
import { logoSummary } from "@/features/plate/logo-presets";
import Link from "next/link";
import { toast } from "sonner";
import { PicturePlaceholder } from "@/components/ui/misc";
import { QuantityInput } from "@/components/ui/quantity";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCart } from "./store";
import { useCartPriceSync } from "./use-price-sync";

const UNAVAILABLE_TEXT = {
  inactive: "Энэ бараа зарагдахаа больсон байна.",
  out: "Энэ бараа түр дууссан байна.",
} as const;

export function CartCheckbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <input
      type="checkbox"
      className="size-5 shrink-0 cursor-pointer accent-foreground disabled:cursor-not-allowed disabled:opacity-40"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      aria-label={label}
    />
  );
}

/** «Бүгдийг сонгох  2/3» header row. */
export function CartSelectAll() {
  const items = useCart((s) => s.items);
  const excluded = useCart((s) => s.excluded);
  const unavailable = useCart((s) => s.unavailable);
  const setAllSelected = useCart((s) => s.setAllSelected);
  const sellable = items.filter((i) => !unavailable[i.key]);
  const selected = sellable.filter((i) => !excluded.includes(i.key)).length;
  const all = sellable.length > 0 && selected === sellable.length;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
      <CartCheckbox checked={all} onChange={() => setAllSelected(!all)} label="Бүгдийг сонгох" disabled={!sellable.length} />
      Бүгдийг сонгох
      <span className="text-muted-foreground">
        {selected}/{items.length}
      </span>
    </label>
  );
}

export function CartLines({ compact }: { compact?: boolean }) {
  const items = useCart((s) => s.items);
  const excluded = useCart((s) => s.excluded);
  const unavailable = useCart((s) => s.unavailable);
  const { setQuantity, remove, restore, toggle } = useCart.getState();
  useCartPriceSync();

  function removeLine(key: string) {
    const index = useCart.getState().items.findIndex((i) => i.key === key);
    const item = remove(key);
    if (!item) return;
    toast(`«${item.name}» устгагдлаа`, { duration: 6000, action: { label: "Буцаах", onClick: () => restore(item, index) } });
  }

  return (
    <ul className="divide-y">
      {items.map((i) => {
        const off = unavailable[i.key];
        const checked = !off && !excluded.includes(i.key);
        return (
          <li key={i.key} className="flex gap-3 py-5 sm:gap-4">
            <div className="flex items-center self-stretch">
              <CartCheckbox checked={checked} disabled={!!off} onChange={() => toggle(i.key)} label={`${i.name} сонгох`} />
            </div>
            <Link href={`/products/${i.slug}`} className={cn("shrink-0", off && "opacity-50")}>
              {i.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.imageUrl} alt="" className="size-20 rounded bg-photo object-cover sm:size-24" />
              ) : (
                <PicturePlaceholder label="Зураг" className="size-20 sm:size-24" />
              )}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex justify-between gap-3">
                <Link href={`/products/${i.slug}`} className={cn("font-semibold leading-snug", off && "text-muted-foreground")}>
                  {i.name}
                </Link>
                <span className="flex shrink-0 flex-col items-end">
                  <span className={i.originalUnitPrice ? "font-semibold text-danger" : "font-semibold"}>
                    {formatMNT(i.unitPrice * i.quantity)}
                  </span>
                  {i.originalUnitPrice && i.originalUnitPrice > i.unitPrice ? (
                    <s className="text-[13px] text-muted-foreground">{formatMNT(i.originalUnitPrice * i.quantity)}</s>
                  ) : null}
                </span>
              </div>
              <span className="text-sm text-muted-foreground">{i.variantLabel}</span>
              {i.originalUnitPrice && i.originalUnitPrice > i.unitPrice ? (
                <span className="text-[13px] text-danger">
                  Хямдралтай: {formatMNT(i.unitPrice)} / ш <s className="text-muted-foreground">{formatMNT(i.originalUnitPrice)}</s>
                </span>
              ) : null}
              {i.customization ? (
                <span className="text-sm text-muted-foreground">
                  “{i.customization.mainText}”{i.customization.subText ? ` · ${i.customization.subText}` : ""}
                  {logoSummary(i.customization) ? ` · ${logoSummary(i.customization)}` : ""}
                </span>
              ) : null}
              {i.leadDays ? <span className="text-[13px] text-muted-foreground">Захиалгаар хийгдэнэ: {i.leadDays} хоног</span> : null}
              {off ? (
                <span className="text-[13px] font-medium text-danger">{UNAVAILABLE_TEXT[off]}</span>
              ) : i.quantity >= i.maxQuantity ? (
                <span className="text-[13px] text-warning">Нөөцөд {i.maxQuantity} ширхэг үлдсэн</span>
              ) : null}
              <div className="mt-1 flex items-center justify-between">
                <QuantityInput
                  value={i.quantity}
                  max={i.maxQuantity}
                  onChange={(n) => setQuantity(i.key, n)}
                  className={cn(compact ? "h-9 [&_button]:size-9" : undefined, off && "pointer-events-none opacity-40")}
                />
                <button
                  type="button"
                  onClick={() => removeLine(i.key)}
                  className="flex size-11 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`${i.name} устгах`}
                >
                  <Trash2 className="size-[18px]" />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
