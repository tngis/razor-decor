"use server";

import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { isSaleEventsEnabled } from "./queries";

export type CurrentPrices = Record<
  string,
  {
    price: number;
    salePrice: number | null;
    /** stock − reserved right now */
    available: number;
    /** variant and product are both on sale */
    active: boolean;
    /** made-to-order days (pushes the earliest delivery day) */
    leadDays: number;
  }
>;

const idsSchema = z.array(z.guid()).min(1).max(50);

/**
 * Current display prices and availability for cart lines: base price from product_variants and
 * the live sale from SQL variant_sale_prices() — the same rule create_order()
 * charges with. Public catalog data only (anon client, RLS applies).
 * Returns null on any failure so the cart keeps what it has.
 */
export async function getCurrentPrices(variantIds: unknown): Promise<CurrentPrices | null> {
  if (!isSupabaseConfigured) return null;
  const parsed = idsSchema.safeParse(variantIds);
  if (!parsed.success) return null;
  const ids = [...new Set(parsed.data)];
  const db = createPublicClient();
  const [base, saleOn] = await Promise.all([
    db.from("product_variants").select("id, price, stock, reserved, is_active, product:products(is_active, lead_time_days)").in("id", ids),
    isSaleEventsEnabled(),
  ]);
  if (base.error) return null;
  const out: CurrentPrices = {};
  for (const v of base.data) {
    const pr = (Array.isArray(v.product) ? v.product[0] : v.product) as { is_active: boolean; lead_time_days: number | null } | null;
    out[v.id] = {
      price: v.price,
      salePrice: null,
      available: Math.max(0, v.stock - v.reserved),
      active: v.is_active && !!pr?.is_active,
      leadDays: pr?.lead_time_days ?? 0,
    };
  }
  if (saleOn) {
    const { data, error } = await db.rpc("variant_sale_prices", { p_variant_ids: ids });
    if (error) return null;
    for (const r of (data ?? []) as { variant_id: string; price: number; sale_price: number }[]) {
      if (out[r.variant_id]) out[r.variant_id] = { ...out[r.variant_id], price: r.price, salePrice: r.sale_price };
    }
  }
  return out;
}
