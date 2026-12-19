"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { error: string };

const adjustSchema = z.object({
  userId: z.uuid(),
  delta: z.coerce
    .number({ error: "Оноо тоо байна" })
    .int("Оноо бүхэл тоо байна")
    .min(-10_000_000, "Хэт их байна")
    .max(10_000_000, "Хэт их байна")
    .refine((v) => v !== 0, "Оноо 0 байж болохгүй"),
  note: z.string().trim().min(3, "Шалтгаан бичнэ үү").max(500, "Шалтгаан хэт урт байна"),
});

/** Manual ± adjustment via the ledger; the apply_loyalty_delta trigger updates points_balance. */
export async function adjustPoints(input: { userId: string; delta: number | string; note: string }): Promise<Result> {
  const staff = await requireRole(["operator", "super_admin"]);
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу утга" };
  const { userId, delta, note } = parsed.data;

  // loyalty_ledger has no insert policy: write with the service role after authorizing above.
  const db = createAdminClient();
  const { data: target } = await db.from("profiles").select("id, points_balance").eq("id", userId).maybeSingle();
  if (!target) return { error: "Харилцагч олдсонгүй" };
  if (target.points_balance + delta < 0) {
    return { error: `Үлдэгдэл хүрэлцэхгүй: одоо ${target.points_balance} оноотой` };
  }

  const { error } = await db
    .from("loyalty_ledger")
    .insert({ user_id: userId, delta, reason: "adjustment", note, created_by: staff.id });
  if (error) {
    // 23514: profiles.points_balance >= 0 check (e.g. a concurrent redemption won the race).
    if (error.code === "23514") return { error: "Онооны үлдэгдэл хасах дүнтэй болох тул хадгалсангүй" };
    return { error: error.message };
  }
  revalidatePath(`/admin/customers/${userId}`);
  revalidatePath("/admin/customers");
  revalidatePath("/admin/loyalty");
  return { ok: true };
}

const roleSchema = z.object({
  userId: z.uuid(),
  role: z.enum(["customer", "operator", "super_admin"]),
});

export async function setCustomerRole(input: { userId: string; role: string }): Promise<Result> {
  const me = await requireRole(["super_admin"]);
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return { error: "Буруу утга" };
  const { userId, role } = parsed.data;
  if (userId === me.id && role !== "super_admin") {
    return { error: "Өөрийнхөө эрхийг бууруулах боломжгүй" };
  }
  // Session client: RLS ("profiles: update own") and guard_profile_update both re-check super_admin.
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", userId).select("id").maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: "Харилцагч олдсонгүй" };
  revalidatePath(`/admin/customers/${userId}`);
  revalidatePath("/admin/customers");
  return { ok: true };
}

const loyaltySettingsSchema = z.object({
  earnPercent: z.coerce
    .number({ error: "Хувь тоо байна" })
    .min(0, "0-ээс бага байж болохгүй")
    .max(50, "50%-аас их байж болохгүй")
    .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "Хамгийн ихдээ 2 орон бутархай"),
  pointValue: z.coerce.number({ error: "Тоо байна" }).int("Бүхэл тоо байна").min(1, "Хамгийн багадаа 1").max(1000, "Хэт их байна"),
});

export async function updateLoyaltySettings(input: { earnPercent: number | string; pointValue: number | string }): Promise<Result> {
  await requireRole(["super_admin"]);
  const parsed = loyaltySettingsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу утга" };
  const supabase = await createClient();
  const { data: cur } = await supabase.from("settings").select("value").eq("key", "loyalty").maybeSingle();
  const prev = cur?.value && typeof cur.value === "object" && !Array.isArray(cur.value) ? (cur.value as Record<string, unknown>) : {};
  const value = {
    ...prev,
    earn_rate: Math.round(parsed.data.earnPercent * 100) / 10_000,
    point_value: parsed.data.pointValue,
  };
  // RLS "settings: super_admin write" enforces the role again.
  const { error } = await supabase
    .from("settings")
    .upsert({ key: "loyalty", value, updated_at: new Date().toISOString() })
    .select("key")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/admin/loyalty");
  return { ok: true };
}
