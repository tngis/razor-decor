import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export type FlagKey =
  | "cnc_orders"
  | "plate_customizer"
  | "loyalty_points"
  | "reviews"
  | "crisp_chat"
  | "hero_3d"
  | "notifications"
  | "blog"
  | "sale_events"
  | "profile_extended";

const DEFAULTS: Record<FlagKey, boolean> = {
  cnc_orders: true,
  plate_customizer: true,
  loyalty_points: true,
  reviews: true,
  crisp_chat: false,
  hero_3d: false,
  // Newer features stay off until their flag row exists (profile_extended defaults on, like its own reader).
  notifications: false,
  blog: false,
  sale_events: false,
  profile_extended: true,
};

export const getFlags = cache(async (): Promise<Record<FlagKey, boolean>> => {
  if (!isSupabaseConfigured) return DEFAULTS;
  const { data } = await createPublicClient().from("feature_flags").select("key, enabled");
  return { ...DEFAULTS, ...Object.fromEntries((data ?? []).map((f) => [f.key, f.enabled])) };
});
