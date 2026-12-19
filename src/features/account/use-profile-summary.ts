"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

export type ProfileSummary = {
  id: string;
  /** Display name; falls back to the phone number. */
  name: string;
  /** Second line: 8-digit phone. */
  handle: string;
  avatar: string | null;
  /** Shows the admin link only (cosmetic): /admin is guarded by proxy.ts and requireRole. */
  isStaff: boolean;
  /** `loyalty_points` feature flag, so the menu hides the points link when it's off. */
  loyaltyOn: boolean;
};

/** Profile edits invalidate this key so the header picks up the change. */
export const PROFILE_SUMMARY_KEY = ["profile-summary"] as const;

async function fetchProfileSummary(): Promise<ProfileSummary | null> {
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const [{ data: row }, { data: flag }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, avatar_url, role").eq("id", data.user.id).maybeSingle(),
    supabase.from("feature_flags").select("enabled").eq("key", "loyalty_points").maybeSingle(),
  ]);
  const p = row as { full_name: string | null; phone: string | null; avatar_url?: string | null; role: string } | null;
  const handle = (p?.phone ?? data.user.phone ?? "").replace(/\D/g, "").slice(-8);
  return {
    id: data.user.id,
    name: p?.full_name?.trim() || handle || "Razor Decor гишүүн",
    handle,
    avatar: p?.avatar_url ?? null,
    isStaff: p?.role === "operator" || p?.role === "super_admin",
    loyaltyOn: flag?.enabled ?? true,
  };
}

/**
 * Smallest set of facts the header needs about the signed-in user. The desktop menu and the
 * mobile menu share this one cached query instead of each reading the session on mount.
 */
export function useProfileSummary() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: PROFILE_SUMMARY_KEY,
    queryFn: fetchProfileSummary,
    enabled: isSupabaseConfigured,
    staleTime: 5 * 60_000,
    gcTime: Infinity,
  });

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void queryClient.invalidateQueries({ queryKey: PROFILE_SUMMARY_KEY });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return {
    profile: query.data ?? null,
    loading: isSupabaseConfigured && query.isPending,
    configured: isSupabaseConfigured,
  };
}
