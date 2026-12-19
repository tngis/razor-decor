import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { CncStatus, OrderStatus } from "@/types/domain";
import type { Gender } from "./schema";

export type ProfileDetails = {
  id: string;
  phone: string | null;
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  birthday: string | null;
  gender: Gender | null;
  carMake: string | null;
  carModel: string | null;
  carPlate: string | null;
  marketingOptOut: boolean;
  deletionRequestedAt: string | null;
  createdAt: string;
};

/** The caller's own profile row, including the optional fields added in 000020. */
export const getMyProfileDetails = cache(async (): Promise<ProfileDetails | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, phone, full_name, email, avatar_url, birthday, gender, car_make, car_model, car_plate, marketing_opt_out, deletion_requested_at, created_at",
    )
    .eq("id", user.id)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    phone: data.phone,
    fullName: data.full_name,
    email: data.email,
    avatarUrl: data.avatar_url,
    birthday: data.birthday,
    gender: data.gender,
    carMake: data.car_make,
    carModel: data.car_model,
    carPlate: data.car_plate,
    marketingOptOut: data.marketing_opt_out ?? false,
    deletionRequestedAt: data.deletion_requested_at,
    createdAt: data.created_at,
  };
});

const SPENT_STATUSES: OrderStatus[] = ["paid", "processing", "shipped", "delivered"];
const CNC_DONE: CncStatus[] = ["handed_over", "rejected", "quote_expired"];

export type AccountOverview = {
  orderCount: number;
  totalSpent: number;
  latestOrder: { id: string; number: string; status: OrderStatus; total: number; createdAt: string } | null;
  activeCnc: { id: string; number: string; status: CncStatus; createdAt: string }[];
};

/** Order / CNC aggregates for the signed-in customer. Filters by user_id explicitly (staff RLS sees everyone). */
export async function getAccountOverview(userId: string): Promise<AccountOverview> {
  const supabase = await createClient();
  const [orders, cnc] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, status, total, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("cnc_requests")
      .select("id, number, status, created_at")
      .eq("user_id", userId)
      .not("status", "in", `(${CNC_DONE.join(",")})`)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  type O = { id: string; number: string; status: OrderStatus; total: number; created_at: string };
  type C = { id: string; number: string; status: CncStatus; created_at: string };
  const rows = (orders.data ?? []) as O[];
  const placed = rows.filter((o) => o.status !== "pending_payment" && o.status !== "cancelled");
  const latest = rows[0];
  return {
    orderCount: placed.length,
    totalSpent: rows.filter((o) => SPENT_STATUSES.includes(o.status)).reduce((s, o) => s + o.total, 0),
    latestOrder: latest
      ? { id: latest.id, number: latest.number, status: latest.status, total: latest.total, createdAt: latest.created_at }
      : null,
    activeCnc: ((cnc.data ?? []) as C[]).map((c) => ({ id: c.id, number: c.number, status: c.status, createdAt: c.created_at })),
  };
}

/** Share of the profile that is filled in (shown as a completion meter). */
export function profileCompletion(p: ProfileDetails) {
  const checks = [!!p.fullName?.trim(), !!p.email, !!p.avatarUrl, !!p.birthday, !!p.gender, !!(p.carMake || p.carModel)];
  const done = checks.filter(Boolean).length;
  return { done, total: checks.length, ratio: done / checks.length };
}
