"use client";

import { useEffect } from "react";
import { getCurrentPrices } from "@/features/sale-events/cart-prices";
import { useCart } from "./store";

// Shared across every mounted cart view so the drawer + page don't double-fetch.
let lastKey = "";
let lastAt = 0;
const MIN_INTERVAL_MS = 60_000;

/**
 * Keeps cart display prices in line with the server (sale started/ended,
 * price changed). Display only: create_order() always recomputes prices.
 */
export function useCartPriceSync(enabled = true) {
  const variantKey = useCart((s) => [...new Set(s.items.map((i) => i.variantId))].sort().join(","));
  useEffect(() => {
    if (!enabled || !variantKey) return;
    const now = Date.now();
    if (variantKey === lastKey && now - lastAt < MIN_INTERVAL_MS) return;
    lastKey = variantKey;
    lastAt = now;
    // Updating the global store after unmount is harmless, so no cancellation.
    getCurrentPrices(variantKey.split(","))
      .then((prices) => {
        if (prices) useCart.getState().syncPrices(prices);
        else lastKey = "";
      })
      .catch(() => {
        lastKey = "";
      });
  }, [enabled, variantKey]);
}
