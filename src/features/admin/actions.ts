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
  processing: "бэлтгэгдэж эхэллээ",
  shipped: "хүргэлтэнд гарлаа",
  delivered: "хүргэгдлээ. Үнэлгээ өгөөрэй!",
};

export async function setOrderStatus(orderId: string, status: OrderStatus, note?: string) {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("staff_set_order_status", { p_order_id: orderId, p_status: status, p_note: note ?? null });
  if (error) return { error: error.message };
  const msg = STATUS_SMS[status];
  const notice = orderNotification({ id: orderId, number: "" }, status);
  if (msg || notice) {
    const { data: o } = await supabase.from("orders").select("number, phone, user_id").eq("id", orderId).single();
    if (o && msg) await sendSms(o.phone, `Razor Decor: ${o.number} захиалга ${msg}`).catch((e) => console.error(e));
    const n = o?.user_id ? orderNotification({ id: orderId, number: o.number }, status) : null;
    if (o?.user_id && n) await notifyUser(o.user_id, n);
  }
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

const quoteSchema = z.object({
  id: z.uuid(),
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
