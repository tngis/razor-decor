import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { getFlags } from "@/lib/flags";
import { createPublicClient } from "@/lib/supabase/public";
import type { Product } from "@/types/domain";
import type { SaleAwareVariant, VariantSale } from "./types";

export const SALE_EVENTS_FLAG = "sale_events";

/** The flag lives in feature_flags; FlagKey (src/lib/flags.ts) does not list it, so read it loosely. Missing -> off. */
export async function isSaleEventsEnabled(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const flags = (await getFlags()) as Record<string, boolean | undefined>;
  return flags[SALE_EVENTS_FLAG] === true;
}

type SaleRow = {
  variant_id: string;
  price: number;
  sale_price: number;
  sale_event_id: string;
  sale_event_name: string;
  sale_ends_at: string;
};

/**
 * Every variant on a live sale right now, keyed by variant id. Computed by SQL
 * `variant_sale_prices()` (same rule create_order() charges with). Fails soft:
 * an error (e.g. migration not applied yet) just means "no sales".
 */
export const getLiveVariantSales = cache(async (): Promise<Map<string, VariantSale>> => {
  const map = new Map<string, VariantSale>();
  if (!(await isSaleEventsEnabled())) return map;
  const { data, error } = await createPublicClient().rpc("variant_sale_prices", {});
  if (error) {
    console.error("variant_sale_prices failed", error.message);
    return map;
  }
  for (const r of (data ?? []) as SaleRow[]) {
    map.set(r.variant_id, {
      salePrice: r.sale_price,
      eventId: r.sale_event_id,
      eventName: r.sale_event_name,
      endsAt: r.sale_ends_at,
    });
  }
  return map;
});

/** Returns the products with `variant.sale` attached (same objects shape, additive field). */
export async function attachSales<T extends Product>(products: T[]): Promise<T[]> {
  if (!products.length) return products;
  const sales = await getLiveVariantSales();
  if (!sales.size) return products;
  return products.map((p) => {
    if (!p.variants.some((v) => sales.has(v.id))) return p;
    return {
      ...p,
      variants: p.variants.map((v): SaleAwareVariant => {
        const sale = sales.get(v.id);
        return sale ? { ...v, sale } : v;
      }),
    };
  });
}

export type LiveSaleEvent = {
  id: string;
  name: string;
  description: string | null;
  bannerUrl: string | null;
  endsAt: string;
};

/** Live events for the /sale page (RLS lets anon read only live ones). */
export const getLiveSaleEvents = cache(async (): Promise<LiveSaleEvent[]> => {
  if (!(await isSaleEventsEnabled())) return [];
  const nowIso = new Date().toISOString();
  const { data, error } = await createPublicClient()
    .from("sale_events")
    .select("id, name, description, banner_url, ends_at")
    .eq("is_active", true)
    .lte("starts_at", nowIso)
    .gt("ends_at", nowIso)
    .order("priority", { ascending: false })
    .order("ends_at");
  if (error) {
    console.error("sale_events read failed", error.message);
    return [];
  }
  return data.map((e) => ({
    id: e.id,
    name: e.name,
    description: e.description,
    bannerUrl: e.banner_url,
    endsAt: e.ends_at,
  }));
});
