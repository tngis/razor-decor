import "server-only";
import { getProfile, isStaff } from "@/lib/auth";
import { verifyAccess } from "@/lib/otp";
import { createAdminClient } from "@/lib/supabase/admin";

/** A visitor may see an order if they own it, are staff, or hold its signed access token. */
export async function canAccessOrder(orderId: string, token: string | null | undefined) {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return false;
  if (verifyAccess("order", orderId, token)) return true;
  const profile = await getProfile();
  if (!profile) return false;
  if (isStaff(profile.role)) return true;
  const { data } = await createAdminClient().from("orders").select("user_id").eq("id", orderId).maybeSingle();
  return data?.user_id === profile.id;
}

export async function canAccessCnc(id: string, token: string | null | undefined) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  if (verifyAccess("cnc", id, token)) return true;
  const profile = await getProfile();
  if (!profile) return false;
  if (isStaff(profile.role)) return true;
  const { data } = await createAdminClient().from("cnc_requests").select("user_id").eq("id", id).maybeSingle();
  return data?.user_id === profile.id;
}
