"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sendSms } from "@/lib/integrations/wesend";
import { signAccess } from "@/lib/otp";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cncNotification, orderNotification } from "@/features/notifications/messages";
import { notifyUser } from "@/features/notifications/server";
import type { OrderStatus } from "@/types/domain";

const STATUS_SMS: Partial<Record<OrderStatus, string>> = {
  shipped: "өнөөдөр хүргэлтэнд гарлаа. Утсаа ойрхон байлгаарай.",
  delivered: "хүргэгдлээ. Үнэлгээ өгөөрэй!",
  cancelled: "цуцлагдлаа. Төлбөр буцаалтын талаар бид тантай холбогдоно.",
};

/** Forward steps that tell the customer something; undo steps (e.g. «Хүргэлтээс буцаасан») stay silent. */
function shouldNotify(from: OrderStatus, to: OrderStatus): boolean {
  if (to === "shipped") return from === "processing" || from === "paid";
  if (to === "delivered") return from === "shipped";
  if (to === "cancelled") return from !== "pending_payment";
  return false;
}

export async function setOrderStatus(orderId: string, status: OrderStatus, note?: string) {
  await requireRole(["operator", "super_admin"]);
  if (!z.guid().safeParse(orderId).success) return { error: "Буруу захиалга" };
  const supabase = await createClient();
  const { data: before } = await supabase.from("orders").select("status, number, phone, user_id").eq("id", orderId).single();
  if (!before) return { error: "Захиалга олдсонгүй" };
  const { error } = await supabase.rpc("staff_set_order_status", { p_order_id: orderId, p_status: status, p_note: note?.trim() || null });
  if (error) return { error: orderStatusError(error.message) };
  if (shouldNotify(before.status, status)) {
    const msg = STATUS_SMS[status];
    if (msg) await sendSms(before.phone, `Razor Decor: ${before.number} захиалга ${msg}`).catch((e) => console.error(e));
    const n = before.user_id ? orderNotification({ id: orderId, number: before.number }, status) : null;
    if (before.user_id && n) await notifyUser(before.user_id, n);
  }
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

function orderStatusError(message: string) {
  const code = message.split(":")[0];
  const map: Record<string, string> = {
    INVALID_TRANSITION: "Энэ төлөвөөс тэр төлөв рүү шилжих боломжгүй",
    USE_PAYMENT_FLOW: "Төлбөрийн төлөвийг QPay эсвэл «Төлсөн гэж тэмдэглэх»-ээр өөрчилнө",
    ORDER_NOT_FOUND: "Захиалга олдсонгүй",
    FORBIDDEN: "Эрх хүрэхгүй",
  };
  return map[code] ?? "Төлөв өөрчилж чадсангүй";
}

const noteSchema = z.object({ orderId: z.guid(), note: z.string().max(2000) });

/** One internal note per order (staff only); an empty note deletes it. */
export async function saveOrderAdminNote(orderId: string, note: string) {
  const profile = await requireRole(["operator", "super_admin"]);
  const parsed = noteSchema.safeParse({ orderId, note });
  if (!parsed.success) return { error: "Тэмдэглэл 2000 тэмдэгтээс хэтэрсэн байна" };
  const supabase = await createClient();
  const text = parsed.data.note.trim();
  const { error } = text
    ? await supabase.from("order_admin_notes").upsert({ order_id: orderId, note: text, updated_at: new Date().toISOString(), updated_by: profile.id })
    : await supabase.from("order_admin_notes").delete().eq("order_id", orderId);
  if (error) return { error: "Хадгалж чадсангүй" };
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

/** Manual payment (bank transfer, cash): the same mark_order_paid() QPay uses. */
export async function markOrderPaidManually(orderId: string) {
  await requireRole(["operator", "super_admin"]);
  if (!z.guid().safeParse(orderId).success) return { error: "Буруу захиалга" };
  const db = createAdminClient();
  const { data: o } = await db.from("orders").select("status, number, phone, user_id").eq("id", orderId).single();
  if (!o) return { error: "Захиалга олдсонгүй" };
  if (o.status === "cancelled") return { error: "Цуцлагдсан захиалгыг төлсөн болгох боломжгүй" };
  const { data: ok, error } = await db.rpc("mark_order_paid", { p_order_id: orderId });
  if (error || !ok) return { error: "Төлсөн гэж тэмдэглэж чадсангүй" };
  await db.from("order_events").update({ note: "Гараар төлсөн гэж тэмдэглэв" }).eq("order_id", orderId).eq("status", "paid").is("note", null);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

const quoteSchema = z.object({
  id: z.guid(),
  amount: z.coerce.number().int().positive(),
  leadDays: z.coerce.number().int().positive().max(365),
  validDays: z.coerce.number().int().positive().max(60).default(7),
  note: z.string().max(1000).optional(),
});

export async function sendCncQuote(formData: FormData) {
  const profile = await requireRole(["operator", "super_admin"]);
  const q = quoteSchema.parse(Object.fromEntries(formData));
  const db = createAdminClient();
  const validUntil = new Date(Date.now() + q.validDays * 86400_000).toISOString();
  const { data: c, error } = await db
    .from("cnc_requests")
    .update({ status: "quoted", quote_amount: q.amount, quote_lead_days: q.leadDays, quote_valid_until: validUntil, quote_note: q.note || null })
    .eq("id", q.id)
    .in("status", ["received", "quoting", "quote_expired"])
    .select("id, number, phone, user_id")
    .single();
  if (error || !c) throw new Error("Санал илгээх боломжгүй төлөв");
  await db.from("cnc_events").insert({ cnc_request_id: c.id, status: "quoted", created_by: profile.id });
  const link = `${env.NEXT_PUBLIC_SITE_URL}/account/cnc/${c.id}?t=${signAccess("cnc", c.id)}`;
  await sendSms(c.phone, `Razor Decor: ${c.number} CNC үнийн санал бэлэн. ${link}`).catch((e) => console.error(e));
  const notice = cncNotification(c, "quoted");
  if (c.user_id && notice) await notifyUser(c.user_id, notice);
  revalidatePath(`/admin/cnc/${c.id}`);
}

const CNC_NEXT = { paid: "in_production", in_production: "ready", ready: "handed_over" } as const;

export async function advanceCnc(id: string, to: "quoting" | "in_production" | "ready" | "handed_over" | "rejected", note?: string) {
  const profile = await requireRole(["operator", "super_admin"]);
  const db = createAdminClient();
  const { data: cur } = await db.from("cnc_requests").select("status, number, user_id").eq("id", id).single();
  const allowed =
    (to === "quoting" && cur?.status === "received") ||
    (to === "rejected" && ["received", "quoting", "quoted"].includes(cur?.status ?? "")) ||
    (cur && CNC_NEXT[cur.status as keyof typeof CNC_NEXT] === to);
  if (!allowed) return { error: "Төлөв шилжүүлэх боломжгүй" };
  await db.from("cnc_requests").update({ status: to, ...(to === "rejected" && note ? { quote_note: note } : {}) }).eq("id", id);
  await db.from("cnc_events").insert({ cnc_request_id: id, status: to, note: note ?? null, created_by: profile.id });
  const notice = cur?.user_id ? cncNotification({ id, number: cur.number }, to) : null;
  if (cur?.user_id && notice) await notifyUser(cur.user_id, notice);
  revalidatePath(`/admin/cnc/${id}`);
  return { ok: true };
}

export async function setFeatureFlag(key: string, enabled: boolean) {
  const profile = await requireRole(["super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("feature_flags").update({ enabled, updated_by: profile.id }).eq("key", key);
  if (error) return { error: error.message };
  revalidatePath("/admin/feature-flags");
  revalidatePath("/", "layout");
  return { ok: true };
}
