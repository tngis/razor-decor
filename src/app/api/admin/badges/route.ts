import { NextResponse } from "next/server";
import { NO_BADGES, type SidebarBadges } from "@/features/admin/nav";
import { getProfile, isStaff } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Sidebar counts: paid orders waiting to be prepared, CNC requests nobody has
 * picked up, and sold-out variants of live products.
 *
 * Their own request rather than awaited in `(admin)/admin/layout.tsx`: the
 * layout re-renders on every admin navigation, so the queries would sit in
 * front of every sidebar click (vonscent learned this the hard way). The counts
 * are decoration; the nav works without them.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured) return NextResponse.json(NO_BADGES);
  const profile = await getProfile();
  // Not staff: zeros, not an error.
  if (!profile || !isStaff(profile.role)) return NextResponse.json(NO_BADGES);

  const supabase = await createClient();
  const [orders, cnc, variants] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid"),
    supabase.from("cnc_requests").select("id", { count: "exact", head: true }).eq("status", "received"),
    // available = stock − reserved is not filterable in PostgREST; the catalog
    // is small enough to compare here.
    supabase
      .from("product_variants")
      .select("stock, reserved, product:products!inner(is_active)")
      .eq("is_active", true)
      .eq("products.is_active", true),
  ]);

  const body: SidebarBadges = {
    newOrders: orders.count ?? 0,
    newCnc: cnc.count ?? 0,
    outOfStock: (variants.data ?? []).filter((v) => v.stock - v.reserved <= 0).length,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
