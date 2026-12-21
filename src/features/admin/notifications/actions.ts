"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { announcementSchema, audienceSchema, type Audience } from "./schema";

function rpcError(message: string) {
  console.error("[announcements]", message);
  if (/function .* does not exist|Could not find the function/i.test(message)) return "20261219000016 migration хэрэгжээгүй байна.";
  if (/FORBIDDEN/.test(message)) return "Зөвхөн super admin илгээнэ.";
  return "Алдаа гарлаа. Дахин оролдоно уу.";
}

/** Recipient count for the confirm step. The RPC re-checks is_super_admin() via the session. */
export async function previewAnnouncement(input: Audience) {
  await requireRole(["super_admin"]);
  const parsed = audienceSchema.safeParse(input);
  if (!parsed.success) return { error: "Буруу сегмент" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_announcement_preview", {
    p_segment: parsed.data.type,
    p_days: parsed.data.type === "recent" ? parsed.data.days : 30,
  });
  if (error) return { error: rpcError(error.message) };
  return { count: (data as number | null) ?? 0 };
}

const sendSchema = announcementSchema.extend({
  id: z.guid(),
  expectedCount: z.number().int().min(1),
  confirmed: z.literal(true),
});

export async function sendAnnouncement(input: z.input<typeof sendSchema>) {
  await requireRole(["super_admin"]);
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу өгөгдөл" };
  const { id, title, body, href, audience, expectedCount } = parsed.data;
  const supabase = await createClient();
  const days = audience.type === "recent" ? audience.days : 30;

  const { data: current, error: countErr } = await supabase.rpc("admin_announcement_preview", { p_segment: audience.type, p_days: days });
  if (countErr) return { error: rpcError(countErr.message) };
  if (current !== expectedCount) {
    return { error: `Хүлээн авагчийн тоо өөрчлөгдсөн (${expectedCount} → ${current}). Дахин шалгаад баталгаажуулна уу.` };
  }

  const { data, error } = await supabase.rpc("admin_send_announcement", {
    p_id: id,
    p_title: title,
    p_body: body || null,
    p_href: href || null,
    p_segment: audience.type,
    p_days: days,
  });
  if (error) {
    if (error.code === "23505") return { error: "Энэ мэдэгдэл аль хэдийн илгээгдсэн" };
    return { error: rpcError(error.message) };
  }
  revalidatePath("/admin/notifications");
  return { ok: true as const, sent: (data as number | null) ?? 0 };
}
