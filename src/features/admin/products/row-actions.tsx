"use client";

import * as React from "react";
import Link from "next/link";
import { Coins, ExternalLink, Eye, EyeOff, MoreHorizontal, PackageOpen, Pencil, Star, StarOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { setProductActive, setProductFeatured } from "./actions";
import { PriceDialog } from "./price-dialog";
import type { RowProduct } from "./stock";
import { StockDialog } from "./stock-dialog";

/** 44px rows on a phone — this menu is the only way to reach these actions. */
const ITEM = cn("min-h-11 text-sm md:min-h-9");

/**
 * Everything an operator does to a product on an ordinary day, on its row
 * (vonscent `product-row-actions`). Stock used to live on a separate
 * /admin/inventory page, so fixing one product's price and count meant two
 * searches on two screens.
 */
export function ProductRowActions({
  product,
  variant = "icon",
}: {
  product: RowProduct;
  /** Phone cards give the trigger the full card width; the table cell doesn't. */
  variant?: "icon" | "block";
}) {
  const [pricing, setPricing] = React.useState(false);
  const [stocking, setStocking] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const noVariants = product.variants.length === 0;

  // Let the menu close (and hand focus back to its trigger) first, then open
  // the dialog on the next frame so the two don't fight over focus.
  const openLater = (fn: () => void) => () => {
    requestAnimationFrame(fn);
  };

  async function run(action: () => Promise<{ ok: true } | { error: string }>, success: string) {
    setBusy(true);
    try {
      const r = await action();
      if ("error" in r) toast.error(r.error);
      else toast.success(success);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {variant === "block" ? (
            <Button variant="secondary" block disabled={busy}>
              <MoreHorizontal />
              Үйлдэл
            </Button>
          ) : (
            <Button variant="ghost" size="icon" aria-label={`${product.name} — үйлдэл`} className="size-9" disabled={busy}>
              <MoreHorizontal />
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuItem onSelect={openLater(() => setPricing(true))} disabled={noVariants} className={ITEM}>
            <Coins />
            Үнэ засах
          </DropdownMenuItem>
          {/* One entry: adding and writing off are chosen inside the dialog. */}
          <DropdownMenuItem onSelect={openLater(() => setStocking(true))} disabled={noVariants} className={ITEM}>
            <PackageOpen />
            Үлдэгдэл засах
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              void run(
                () => setProductFeatured(product.id, !product.isFeatured),
                product.isFeatured ? `«${product.name}» онцлохоос хасагдлаа.` : `«${product.name}» онцлох боллоо. Нүүрийн онцлох хэсэгт харагдана.`,
              )
            }
            className={ITEM}
          >
            {product.isFeatured ? <StarOff /> : <Star />}
            {product.isFeatured ? "Онцлохоос хасах" : "Онцлох болгох"}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              void run(
                () => setProductActive(product.id, !product.isActive),
                product.isActive ? `«${product.name}» нуугдлаа. Сайтад харагдахгүй.` : `«${product.name}» сайтад нийтлэгдлээ.`,
              )
            }
            className={ITEM}
          >
            {product.isActive ? <EyeOff /> : <Eye />}
            {product.isActive ? "Нуух" : "Нийтлэх"}
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={ITEM}>
            <Link href={`/admin/products/${product.id}`}>
              <Pencil />
              Бүрэн засварлах
            </Link>
          </DropdownMenuItem>
          {product.isActive ? (
            <DropdownMenuItem asChild className={ITEM}>
              <a href={`/products/${product.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink />
                Сайтад харах
              </a>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Mounted only while open: a page of rows shouldn't carry a live form each. */}
      {pricing ? <PriceDialog open onOpenChange={setPricing} product={product} /> : null}
      {stocking ? <StockDialog open onOpenChange={setStocking} product={product} /> : null}
    </>
  );
}
