"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { getCurrentPrices } from "@/features/sale-events/cart-prices";
import { useCart } from "./store";

// Shared across every mounted cart view so the drawer + page don't double-fetch.
let lastKey = "";
let lastAt = 0;
const MIN_INTERVAL_MS = 60_000;

/**
 * Keeps cart prices, stock limits and availability in line with the server
 * (sale started/ended, price changed, sold out). Display only: create_order()
 * always recomputes prices and checks stock.
 */
export function useCartPriceSync(enabled = true) {
  const variantKey = useCart((s) => [...new Set([...s.items, ...(s.buyNow ? [s.buyNow] : [])].map((i) => i.variantId))].sort().join(","));
  useEffect(() => {
    if (!enabled || !variantKey) return;
    const now = Date.now();
    if (variantKey === lastKey && now - lastAt < MIN_INTERVAL_MS) return;
    lastKey = variantKey;
    lastAt = now;
    // Updating the global store after unmount is harmless, so no cancellation.
    getCurrentPrices(variantKey.split(","))
      .then((prices) => {
        if (!prices) {
          lastKey = "";
          return;
        }
        const { clamped, repriced } = useCart.getState().syncPrices(prices);
        if (clamped.length) {
          toast.warning("Сагс шинэчлэгдлээ", {
            description: `Үлдэгдэл хүрэлцэхгүй тул тоо ширхэгийг багасгалаа: ${clamped.map((c) => `${c.name} ${c.from} → ${c.to} ш`).join(", ")}`,
          });
        }
        if (repriced.length) toast.message(`Үнэ өөрчлөгдсөн тул шинэчиллээ: ${repriced.join(", ")}`);
      })
      .catch(() => {
        lastKey = "";
      });
  }, [enabled, variantKey]);
}

/** Fetch prices now (after the server reported TOTAL_CHANGED), bypassing the throttle. */
export async function refreshCartPrices() {
  const { items, buyNow } = useCart.getState();
  const ids = [...new Set([...items, ...(buyNow ? [buyNow] : [])].map((i) => i.variantId))];
  if (!ids.length) return;
  const prices = await getCurrentPrices(ids).catch(() => null);
  if (prices) useCart.getState().syncPrices(prices);
}
