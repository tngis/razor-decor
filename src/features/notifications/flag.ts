import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

/** `notifications` feature flag. Off when the row (i.e. the migration) is missing. */
export const isNotificationsEnabled = cache(async (): Promise<boolean> => {
  if (!isSupabaseConfigured) return false;
  const { data } = await createPublicClient().from("feature_flags").select("enabled").eq("key", "notifications").maybeSingle();
  return data?.enabled === true;
});
