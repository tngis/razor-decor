"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { PicturePlaceholder } from "@/components/ui/misc";
import { QuantityInput } from "@/components/ui/quantity";
import { formatMNT } from "@/lib/format";
import { useCart } from "./store";
import { useCartPriceSync } from "./use-price-sync";

export function CartLines({ compact }: { compact?: boolean }) {
  const { items, setQuantity, remove } = useCart();
  useCartPriceSync();
  return (
    <ul className="divide-y">
      {items.map((i) => (
        <li key={i.key} className="flex gap-4 py-5">
          <Link href={`/products/${i.slug}`} className="shrink-0">
            {i.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.imageUrl} alt="" className="size-20 rounded object-cover sm:size-24" />
            ) : (
              <PicturePlaceholder label="Зураг" className="size-20 sm:size-24" />
            )}
          </Link>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex justify-between gap-3">
              <Link href={`/products/${i.slug}`} className="font-semibold leading-snug">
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
                {i.customization.logoPath ? " · логотой" : ""}
              </span>
            ) : null}
            {i.quantity >= i.maxQuantity ? (
              <span className="text-[13px] text-warning">Нөөцөд {i.maxQuantity} ширхэг үлдсэн</span>
            ) : null}
            <div className="mt-1 flex items-center justify-between">
              <QuantityInput
                value={i.quantity}
                max={i.maxQuantity}
                onChange={(n) => setQuantity(i.key, n)}
                className={compact ? "h-9 [&_button]:size-9" : undefined}
              />
              <button
                type="button"
                onClick={() => remove(i.key)}
                className="flex size-11 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`${i.name} устгах`}
              >
                <Trash2 className="size-[18px]" />
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
