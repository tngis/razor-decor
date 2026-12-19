import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export type StoreInfo = { name: string; phone: string; email: string; address: string; hours: string };
export type LoyaltyInfo = { earnRate: number; pointValue: number };

const DEFAULT_STORE: StoreInfo = { name: "Razor Decor", phone: "", email: "", address: "", hours: "" };
const DEFAULT_LOYALTY: LoyaltyInfo = { earnRate: 0.01, pointValue: 1 };

async function readSetting(key: string): Promise<Record<string, unknown> | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await createPublicClient().from("settings").select("value").eq("key", key).maybeSingle();
  const value = data?.value;
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

const str = (v: unknown, fallback: string) => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** settings.store — edited in /admin/settings. Empty strings mean "not set". */
export const getStoreInfo = cache(async (): Promise<StoreInfo> => {
  const v = await readSetting("store");
  if (!v) return DEFAULT_STORE;
  return {
    name: str(v.name, DEFAULT_STORE.name) || DEFAULT_STORE.name,
    phone: str(v.phone, ""),
    email: str(v.email, ""),
    address: str(v.address, ""),
    hours: str(v.hours, ""),
  };
});

/** settings.loyalty — edited in /admin/loyalty. earn_rate is read by mark_order_paid. */
export const getLoyaltyInfo = cache(async (): Promise<LoyaltyInfo> => {
  const v = await readSetting("loyalty");
  if (!v) return DEFAULT_LOYALTY;
  return { earnRate: num(v.earn_rate, DEFAULT_LOYALTY.earnRate), pointValue: num(v.point_value, DEFAULT_LOYALTY.pointValue) };
});

/** 0.015 -> "1.5" */
export function formatPercent(rate: number) {
  return (Math.round(rate * 10000) / 100).toLocaleString("mn-MN", { maximumFractionDigits: 2 });
}
