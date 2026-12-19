"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { notifyAdmins } from "@/lib/integrations/notify";
import { getCurrentUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { profileSchema, type ProfileFieldErrors, type ProfileInput } from "./schema";

type Result = { ok: true } | { error: string; fieldErrors?: ProfileFieldErrors };

function revalidateAccount() {
  revalidatePath("/account", "layout");
}

async function requireUserId() {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

/** Personal info + car info. Session client: RLS + guard_profile_update keep role/points/phone untouchable. */
export async function updateProfile(input: ProfileInput): Promise<Result> {
  const userId = await requireUserId();
  if (!userId) return { error: "Нэвтэрнэ үү" };
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: ProfileFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof ProfileInput | undefined;
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { error: parsed.error.issues[0]?.message ?? "Буруу утга", fieldErrors };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: v.fullName,
      email: v.email,
      birthday: v.birthday,
      gender: v.gender,
      car_make: v.carMake,
      car_model: v.carModel,
      car_plate: v.carPlate,
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    console.error("updateProfile", error);
    return { error: "Хадгалж чадсангүй" };
  }
  revalidateAccount();
  return { ok: true };
}

const marketingSchema = z.object({ optIn: z.boolean() });

export async function setMarketingOptIn(input: { optIn: boolean }): Promise<Result> {
  const userId = await requireUserId();
  if (!userId) return { error: "Нэвтэрнэ үү" };
  const parsed = marketingSchema.safeParse(input);
  if (!parsed.success) return { error: "Буруу утга" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ marketing_opt_out: !parsed.data.optIn })
    .eq("id", userId)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Хадгалж чадсангүй" };
  revalidateAccount();
  return { ok: true };
}

const avatarPathSchema = z
  .string()
  .max(300)
  .regex(/^[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/);

/**
 * Called after the browser uploaded the file to `avatars/<uid>/…` (bucket policies limit writes
 * to the caller's folder). Stores the public URL; null removes the avatar.
 */
export async function setAvatar(input: { path: string | null }): Promise<Result> {
  const userId = await requireUserId();
  if (!userId) return { error: "Нэвтэрнэ үү" };
  const supabase = await createClient();

  const { data: current } = await supabase.from("profiles").select("avatar_url").eq("id", userId).maybeSingle();
  const prefix = `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/`;
  const oldPath = current?.avatar_url?.startsWith(prefix) ? current.avatar_url.slice(prefix.length) : null;

  let url: string | null = null;
  if (input.path !== null) {
    const parsed = avatarPathSchema.safeParse(input.path);
    if (!parsed.success || !parsed.data.startsWith(`${userId}/`)) return { error: "Буруу файл" };
    url = supabase.storage.from("avatars").getPublicUrl(parsed.data).data.publicUrl;
  }

  const { data, error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId).select("id").maybeSingle();
  if (error || !data) return { error: "Зураг хадгалж чадсангүй" };

  // Best effort: drop the previous file from the user's own folder.
  if (oldPath && oldPath !== input.path && oldPath.startsWith(`${userId}/`)) {
    await supabase.storage.from("avatars").remove([oldPath]);
  }
  revalidateAccount();
  return { ok: true };
}

const deletionSchema = z.object({ reason: z.string().trim().max(500, "Шалтгаан хэт урт байна") });

/** Records an account-deletion request for admins to process manually. Nothing is deleted here. */
export async function requestAccountDeletion(input: { reason: string }): Promise<Result> {
  const userId = await requireUserId();
  if (!userId) return { error: "Нэвтэрнэ үү" };
  const parsed = deletionSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу утга" };
  const supabase = await createClient();
  const { data: before } = await supabase
    .from("profiles")
    .select("phone, full_name, deletion_requested_at")
    .eq("id", userId)
    .maybeSingle();
  if (!before) return { error: "Профайл олдсонгүй" };
  if (before.deletion_requested_at) return { ok: true };

  // The guard trigger stamps the real time; the value sent here is only a marker.
  const { error } = await supabase
    .from("profiles")
    .update({ deletion_requested_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) return { error: "Хүсэлт илгээж чадсангүй" };

  const reason = parsed.data.reason ? `\nШалтгаан: ${parsed.data.reason}` : "";
  await notifyAdmins(
    `🗑 Бүртгэл устгах хүсэлт\n${before.full_name ?? "Нэргүй"} · ${before.phone ?? "-"}\n/admin/customers/${userId}${reason}`,
  );
  revalidateAccount();
  return { ok: true };
}

export async function cancelAccountDeletion(): Promise<Result> {
  const userId = await requireUserId();
  if (!userId) return { error: "Нэвтэрнэ үү" };
  const supabase = await createClient();
  const { data: before } = await supabase.from("profiles").select("phone, deletion_requested_at").eq("id", userId).maybeSingle();
  if (!before?.deletion_requested_at) return { ok: true };
  const { error } = await supabase.from("profiles").update({ deletion_requested_at: null }).eq("id", userId);
  if (error) return { error: "Цуцалж чадсангүй" };
  await notifyAdmins(`↩️ Бүртгэл устгах хүсэлтээ цуцаллаа\n${before.phone ?? "-"}\n/admin/customers/${userId}`);
  revalidateAccount();
  return { ok: true };
}
