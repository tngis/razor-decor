"use server";

import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { isSaleEventsEnabled } from "./queries";

export type CurrentPrices = Record<string, { price: number; salePrice: number | null }>;

const idsSchema = z.array(z.uuid()).min(1).max(50);

/**
 * Current display prices for cart lines: base price from product_variants and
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
    db.from("product_variants").select("id, price").in("id", ids),
    isSaleEventsEnabled(),
  ]);
  if (base.error) return null;
  const out: CurrentPrices = {};
  for (const v of base.data) out[v.id] = { price: v.price, salePrice: null };
  if (saleOn) {
    const { data, error } = await db.rpc("variant_sale_prices", { p_variant_ids: ids });
    if (error) return null;
    for (const r of (data ?? []) as { variant_id: string; price: number; sale_price: number }[]) {
      out[r.variant_id] = { price: r.price, salePrice: r.sale_price };
    }
  }
  return out;
}
