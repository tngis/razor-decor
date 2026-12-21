"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CurrentPrices } from "@/features/sale-events/cart-prices";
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
  /** Made-to-order days, refreshed from the server; pushes the earliest delivery day. */
  leadDays?: number;
  customization?: PlateCustomization;
};

/** Why a line cannot be ordered right now (refreshed from the server, not persisted). */
export type Unavailable = "inactive" | "out";

export type SyncChanges = { clamped: { name: string; from: number; to: number }[]; repriced: string[] };

type CartState = {
  items: CartItem[];
  /** Keys of unchecked lines: new lines start checked, only checked lines are ordered (Vonscent model). */
  excluded: string[];
  unavailable: Record<string, Unavailable>;
  /**
   * «Шууд захиалах» line (Vonscent `buyNow`): it never enters `items`, and while
   * it is set checkout orders only this line. So buying now does not drag the
   * cart along, pressing it twice does not grow a quantity, and backing out
   * leaves the cart exactly as it was. Persisted, so a QPay round trip or a
   * reload does not lose it.
   */
  buyNow: CartItem | null;
  /** Lines of the order waiting for payment; removed once it is paid. `buyNow`: the order was the buy-now line, the cart is untouched. */
  pending: PendingOrder | null;
  drawerOpen: boolean;
  add: (item: Omit<CartItem, "key">) => void;
  /** «Шууд захиалах»: replaces any previous buy-now line; the cart is not touched. */
  startBuyNow: (item: Omit<CartItem, "key">) => void;
  /** Back to ordering the cart (its own «Захиалах» buttons call this). */
  clearBuyNow: () => void;
  setBuyNowQuantity: (quantity: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => CartItem | undefined;
  /** Undo a remove (puts the line back where it was). */
  restore: (item: CartItem, index: number) => void;
  toggle: (key: string) => void;
  setAllSelected: (selected: boolean) => void;
  removeSelected: () => void;
  clear: () => void;
  markOrdered: (pending: PendingOrder) => void;
  /** After payment: drop the lines that were ordered (other lines stay for later). */
  clearOrdered: (orderId?: string) => void;
  setDrawerOpen: (open: boolean) => void;
  /** Apply live prices/stock (see useCartPriceSync); returns what changed for a toast. */
  syncPrices: (prices: CurrentPrices) => SyncChanges;
};

/**
 * The order waiting for payment (Vonscent pending-order). Coming back from the
 * pay page and pressing «Төлбөр төлөх» with the same contents (`signature`)
 * reuses `requestId`, so create_order hands back that order instead of
 * reserving stock a second time.
 */
export type PendingOrder = {
  orderId: string;
  keys: string[];
  /** The order was the buy-now line: paying it leaves the cart untouched. */
  buyNow?: boolean;
  requestId?: string;
  signature?: string;
  accessToken?: string;
};

export function lineKey(variantId: string, customization?: PlateCustomization) {
  if (!customization) return variantId;
  const c = customization;
  return [variantId, c.mainText, c.subText, c.logoKind, c.logoPreset, c.logoPath, c.logoRequest, c.logoLayout].map((v) => v ?? "").join("|");
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      excluded: [],
      unavailable: {},
      buyNow: null,
      pending: null,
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
          // Adding a line always (re)checks it.
          return { items, excluded: s.excluded.filter((k) => k !== key), drawerOpen: true };
        }),
      startBuyNow: (item) =>
        set({
          buyNow: { ...item, key: lineKey(item.variantId, item.customization), quantity: Math.max(1, Math.min(item.quantity, item.maxQuantity)) },
          drawerOpen: false,
        }),
      clearBuyNow: () => set({ buyNow: null }),
      setBuyNowQuantity: (quantity) =>
        set((s) => (s.buyNow ? { buyNow: { ...s.buyNow, quantity: Math.max(1, Math.min(quantity, s.buyNow.maxQuantity)) } } : s)),
      setQuantity: (key, quantity) =>
        set((s) => ({
          items: s.items.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxQuantity)) } : i)),
        })),
      remove: (key) => {
        const item = get().items.find((i) => i.key === key);
        set((s) => ({
          items: s.items.filter((i) => i.key !== key),
          excluded: s.excluded.filter((k) => k !== key),
          // Vonscent: removing a product also drops the same buy-now line.
          buyNow: s.buyNow?.key === key ? null : s.buyNow,
        }));
        return item;
      },
      restore: (item, index) =>
        set((s) => {
          if (s.items.some((i) => i.key === item.key)) return s;
          const items = [...s.items];
          items.splice(Math.min(index, items.length), 0, item);
          return { items };
        }),
      toggle: (key) =>
        set((s) => ({ excluded: s.excluded.includes(key) ? s.excluded.filter((k) => k !== key) : [...s.excluded, key] })),
      setAllSelected: (selected) =>
        set((s) => ({ excluded: selected ? Object.keys(s.unavailable).filter((k) => s.items.some((i) => i.key === k)) : s.items.map((i) => i.key) })),
      removeSelected: () =>
        set((s) => ({ items: s.items.filter((i) => s.excluded.includes(i.key)), excluded: s.excluded })),
      clear: () => set({ items: [], excluded: [], buyNow: null, pending: null }),
      markOrdered: (pending) => set({ pending }),
      clearOrdered: (orderId) =>
        set((s) => {
          if (!s.pending || (orderId && s.pending.orderId !== orderId)) return s;
          // A buy-now order never touched the cart, so nothing leaves it.
          if (s.pending.buyNow) return { buyNow: s.buyNow && s.pending.keys.includes(s.buyNow.key) ? null : s.buyNow, pending: null };
          const done = new Set(s.pending.keys);
          return { items: s.items.filter((i) => !done.has(i.key)), excluded: s.excluded.filter((k) => !done.has(k)), pending: null };
        }),
      setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
      syncPrices: (prices) => {
        const changes: SyncChanges = { clamped: [], repriced: [] };
        set((s) => {
          const unavailable: Record<string, Unavailable> = {};
          const newlyOff: string[] = [];
          const apply = (i: CartItem) => {
            const p = prices[i.variantId];
            if (!p) return i;
            const unitPrice = p.salePrice ?? p.price;
            const originalUnitPrice = p.salePrice != null ? p.price : undefined;
            if (unitPrice !== i.unitPrice) changes.repriced.push(i.name);
            const reason: Unavailable | null = !p.active ? "inactive" : p.available < 1 ? "out" : null;
            if (reason) {
              unavailable[i.key] = reason;
              if (!s.unavailable[i.key]) newlyOff.push(i.key);
            }
            const maxQuantity = Math.max(1, p.available);
            let quantity = i.quantity;
            if (!reason && quantity > p.available) {
              changes.clamped.push({ name: i.name, from: quantity, to: p.available });
              quantity = p.available;
            }
            return { ...i, unitPrice, originalUnitPrice, maxQuantity, quantity, leadDays: p.leadDays };
          };
          const items = s.items.map(apply);
          const buyNow = s.buyNow ? apply(s.buyNow) : null;
          // Lines that cannot be sold are unchecked so they never reach checkout.
          const excluded = [...new Set([...s.excluded, ...newlyOff])];
          return { items, buyNow, unavailable, excluded };
        });
        return changes;
      },
    }),
    {
      name: "rd-cart",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items, excluded: s.excluded, buyNow: s.buyNow, pending: s.pending }),
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<CartState>;
        if (version < 2) return { items: p.items ?? [], excluded: [], buyNow: null, pending: null };
        return p as CartState;
      },
    },
  ),
);

/** Lines that will be ordered: checked and currently sellable. */
export function selectedItems(s: Pick<CartState, "items" | "excluded" | "unavailable">): CartItem[] {
  return s.items.filter((i) => !s.excluded.includes(i.key) && !s.unavailable[i.key]);
}

export function cartTotals(items: CartItem[], earnRate = 0.01) {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  return { subtotal, count, pointsToEarn: Math.floor(subtotal * earnRate) };
}

/**
 * What checkout orders: the buy-now line alone when one is active (whatever the
 * cart holds), otherwise the checked, sellable cart lines.
 */
export function useCheckoutItems(): { items: CartItem[]; buyNow: boolean } {
  const selected = useSelectedItems();
  const buyNow = useCart((s) => s.buyNow);
  const unavailable = useCart((s) => s.unavailable);
  return useMemo(
    () => (buyNow ? { items: unavailable[buyNow.key] ? [] : [buyNow], buyNow: true } : { items: selected, buyNow: false }),
    [buyNow, selected, unavailable],
  );
}

/** Checked, sellable lines (memoised so zustand selectors stay stable). */
export function useSelectedItems(): CartItem[] {
  const items = useCart((s) => s.items);
  const excluded = useCart((s) => s.excluded);
  const unavailable = useCart((s) => s.unavailable);
  return useMemo(() => selectedItems({ items, excluded, unavailable }), [items, excluded, unavailable]);
}
