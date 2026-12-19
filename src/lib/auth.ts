import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/types/domain";

export type Profile = {
  id: string;
  phone: string | null;
  fullName: string | null;
  email: string | null;
  role: Role;
  pointsBalance: number;
};

export const getCurrentUser = cache(async () => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, phone, full_name, email, role, points_balance")
    .eq("id", user.id)
    .single();
  if (!data) return null;
  return {
    id: data.id,
    phone: data.phone,
    fullName: data.full_name,
    email: data.email,
    role: data.role,
    pointsBalance: data.points_balance,
  };
});

export async function requireProfile(next = "/account") {
  const profile = await getProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(next)}`);
  return profile;
}

export function isStaff(role: Role | undefined) {
  return role === "operator" || role === "super_admin";
}

export async function requireRole(roles: Role[]) {
  const profile = await requireProfile("/admin");
  if (!roles.includes(profile.role)) redirect("/");
  return profile;
}
