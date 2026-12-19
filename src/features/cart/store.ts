"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlateCustomization } from "@/types/domain";

export type CartItem = {
  /** variantId + customization fingerprint, so two different plates are two lines */
  key: string;
  productId: string;
  slug: string;
  name: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  /** Display price only. The server recomputes every price at checkout. */
  unitPrice: number;
  /** Price before a live sale (display: strikethrough). Undefined when not on sale. */
  originalUnitPrice?: number;
  imageUrl: string | null;
  quantity: number;
  maxQuantity: number;
  customization?: PlateCustomization;
};

type CartState = {
  items: CartItem[];
  drawerOpen: boolean;
  add: (item: Omit<CartItem, "key">) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setDrawerOpen: (open: boolean) => void;
  /** Refresh display prices from the server (see useCartPriceSync). */
  syncPrices: (prices: Record<string, { price: number; salePrice: number | null }>) => void;
};

export function lineKey(variantId: string, customization?: PlateCustomization) {
  if (!customization) return variantId;
  const c = customization;
  return `${variantId}|${c.mainText}|${c.subText ?? ""}|${c.logoPath ?? ""}|${c.logoLayout ?? ""}`;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      drawerOpen: false,
      add: (item) =>
        set((s) => {
          const key = lineKey(item.variantId, item.customization);
          const existing = s.items.find((i) => i.key === key);
          const items = existing
            ? s.items.map((i) =>
                i.key === key ? { ...i, quantity: Math.min(i.quantity + item.quantity, item.maxQuantity) } : i,
              )
            : [...s.items, { ...item, key, quantity: Math.min(item.quantity, item.maxQuantity) }];
          return { items, drawerOpen: true };
        }),
      setQuantity: (key, quantity) =>
        set((s) => ({
          items: s.items.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxQuantity)) } : i)),
        })),
      remove: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key) })),
      clear: () => set({ items: [] }),
      setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
      syncPrices: (prices) =>
        set((s) => {
          let changed = false;
          const items = s.items.map((i) => {
            const p = prices[i.variantId];
            if (!p) return i;
            const unitPrice = p.salePrice ?? p.price;
            const originalUnitPrice = p.salePrice != null ? p.price : undefined;
            if (unitPrice === i.unitPrice && originalUnitPrice === i.originalUnitPrice) return i;
            changed = true;
            return { ...i, unitPrice, originalUnitPrice };
          });
          return changed ? { items } : s;
        }),
    }),
    {
      name: "rd-cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items }),
    },
  ),
);

export function cartTotals(items: CartItem[], earnRate = 0.01) {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  return { subtotal, count, pointsToEarn: Math.floor(subtotal * earnRate) };
}
