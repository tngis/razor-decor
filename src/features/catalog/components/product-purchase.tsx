"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuantityInput } from "@/components/ui/quantity";
import { useCart } from "@/features/cart/store";
import { SaleCountdown } from "@/features/sale-events/countdown";
import { discountPercent, effectivePrice, productSale, variantSale } from "@/features/sale-events/types";
import { formatMNT } from "@/lib/format";
import type { Product } from "@/types/domain";
import { findVariant, initialSelection, missingOptions, priceRange, variantLabel, type Selection } from "../variants";
import { Gallery } from "./gallery";
import { VariantPicker } from "./variant-picker";

export function ProductPurchase({ product, children }: { product: Product; children?: React.ReactNode }) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const startBuyNow = useCart((s) => s.startBuyNow);
  const [selection, setSelection] = useState<Selection>(() => initialSelection(product));
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);

  const variant = findVariant(product, selection);
  const missing = missingOptions(product, selection);
  // Sale prices come from SQL variant_sale_prices() via catalog queries; base price otherwise.
  const range = priceRange(
    product.variants.map((v) => ({ ...v, price: effectivePrice(v) })),
    selection,
  );
  const sale = variant ? variantSale(variant) : null;
  const productSaleInfo = productSale(product);
  const unitPrice = variant ? effectivePrice(variant) : range.min;
  const soldOut = variant ? variant.available <= 0 : false;
  const colorOpt = product.options.find((o) => o.type === "color");

  const price = variant
    ? formatMNT(unitPrice)
    : range.min === range.max
      ? formatMNT(range.min)
      : `${formatMNT(range.min)}-с`;

  function addToCart(goToCheckout: boolean) {
    setTried(true);
    if (!variant || soldOut) return;
    const line = {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      variantId: variant.id,
      variantLabel: variantLabel(variant),
      sku: variant.sku,
      unitPrice: effectivePrice(variant),
      originalUnitPrice: sale ? variant.price : undefined,
      imageUrl: variant.imageUrl ?? product.images[0]?.url ?? null,
      quantity: qty,
      maxQuantity: variant.available,
    };
    if (goToCheckout) {
      // Buy now goes around the cart (Vonscent): only this line is ordered.
      startBuyNow(line);
      router.push("/checkout");
    } else add(line);
  }

  const cta = (
    <>
      <Button size="lg" className="flex-1" onClick={() => addToCart(false)} aria-disabled={!variant || soldOut}>
        {soldOut ? "Дууссан" : "Сагслах"}
      </Button>
      <Button size="lg" variant="outline" className="flex-1" onClick={() => addToCart(true)} aria-disabled={!variant || soldOut}>
        Шууд захиалах
      </Button>
    </>
  );

  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-12">
      <div className="md:sticky md:top-[calc(var(--header-offset)+1.5rem)] md:self-start md:transition-[top] md:duration-300">
        <Gallery images={product.images} name={product.name} activeColor={colorOpt ? selection[colorOpt.name] : undefined} />
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          {product.category ? <span className="text-sm text-muted-foreground">{product.category.name}</span> : null}
          <h1 className="text-[32px] font-bold leading-tight md:text-[40px]">{product.name}</h1>
          {product.ratingCount > 0 ? (
            <a href="#reviews" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              ★ {product.ratingAvg.toFixed(1)} · {product.ratingCount} үнэлгээ
            </a>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
            <span className={sale || (!variant && productSaleInfo) ? "text-[28px] font-bold text-danger" : "text-[28px] font-bold"}>
              {price}
            </span>
            {variant && sale ? (
              <>
                <s className="text-lg text-muted-foreground">{formatMNT(variant.price)}</s>
                <span className="rounded bg-danger px-2 py-0.5 text-sm font-semibold text-white">
                  −{discountPercent(variant.price, sale.salePrice)}%
                </span>
              </>
            ) : !variant && productSaleInfo && productSaleInfo.maxPercent > 0 ? (
              <span className="rounded bg-danger px-2 py-0.5 text-sm font-semibold text-white">
                −{productSaleInfo.maxPercent}% хүртэл
              </span>
            ) : null}
          </span>
          {sale || (!variant && productSaleInfo) ? (
            <span className="text-sm font-medium text-danger">
              {(sale ?? productSaleInfo)!.eventName} ·{" "}
              <SaleCountdown endsAt={(sale ?? productSaleInfo)!.endsAt} />
            </span>
          ) : null}
          {variant ? (
            <span className="text-sm text-muted-foreground">
              Энэ худалдан авалтаар +{Math.floor(unitPrice * qty * 0.01)} оноо цуглуулна
            </span>
          ) : null}
          {product.bundleNote ? <span className="text-sm text-muted-foreground">{product.bundleNote}</span> : null}
        </div>

        <VariantPicker
          product={product}
          selection={selection}
          onChange={(name, value) => setSelection((s) => ({ ...s, [name]: value }))}
          highlightMissing={tried}
        />

        {variant && variant.available > 0 && variant.available <= 3 ? (
          <p className="text-sm font-medium text-warning">Нөөцөд {variant.available} ширхэг үлдсэн</p>
        ) : null}

        <div className="flex flex-col gap-3">
          <QuantityInput value={qty} onChange={setQty} max={variant?.available || 99} className="self-start" />
          {tried && missing.length ? (
            <p className="text-sm text-danger">Сагслахын өмнө {missing.join(", ").toLowerCase()}-аа сонгоно уу</p>
          ) : null}
          <div className="hidden gap-3 sm:flex">{cta}</div>
        </div>

        {children}
      </div>

      {/* Mobile: sticky buy bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex in-data-keyboard:hidden gap-3 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">{cta}</div>
    </div>
  );
}
