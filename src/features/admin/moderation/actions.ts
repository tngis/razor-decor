"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sendSms } from "@/lib/integrations/wesend";
import { createClient } from "@/lib/supabase/server";
import { returnNotification } from "@/features/notifications/messages";
import { notifyUser } from "@/features/notifications/server";

type Result = { ok: true } | { error: string };

// ---------------------------------------------------------------------------
// Reviews: publish / hide. Product rating aggregates are refreshed by trigger.
// ---------------------------------------------------------------------------
const reviewStatusSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(200),
  status: z.enum(["published", "hidden"]),
});

export async function setReviewStatus(ids: string[], status: "published" | "hidden"): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = reviewStatusSchema.safeParse({ ids, status });
  if (!parsed.success) return { error: "Буруу өгөгдөл" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("reviews").update({ status: parsed.data.status }).in("id", parsed.data.ids).select("id, products(slug)");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Сэтгэгдэл олдсонгүй" };
  revalidatePath("/admin/reviews");
  for (const r of data) {
    const slug = (r.products as unknown as { slug?: string } | null)?.slug;
    if (slug) revalidatePath(`/products/${slug}`);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Feedback & custom/wholesale requests: new -> contacted -> closed
// ---------------------------------------------------------------------------
const requestStatusSchema = z.object({
  kind: z.enum(["feedback", "custom_requests"]),
  id: z.uuid(),
  status: z.enum(["new", "contacted", "closed"]),
});

export async function setRequestStatus(kind: "feedback" | "custom_requests", id: string, status: "new" | "contacted" | "closed"): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = requestStatusSchema.safeParse({ kind, id, status });
  if (!parsed.success) return { error: "Буруу өгөгдөл" };
  const supabase = await createClient();
  const { data, error } = await supabase.from(parsed.data.kind).update({ status: parsed.data.status }).eq("id", parsed.data.id).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Хүсэлт олдсонгүй" };
  revalidatePath("/admin/feedback");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Returns: requested -> approved | rejected, approved -> completed.
// Status only: refunds, stock and points are handled manually by staff.
// ---------------------------------------------------------------------------
const RETURN_FROM = { approve: "requested", reject: "requested", complete: "approved" } as const;
const RETURN_TO = { approve: "approved", reject: "rejected", complete: "completed" } as const;

const returnSchema = z
  .object({
    id: z.uuid(),
    action: z.enum(["approve", "reject", "complete"]),
    note: z.string().trim().max(1000).optional(),
  })
  .refine((v) => v.action !== "reject" || (v.note?.length ?? 0) >= 3, { message: "Татгалзсан шалтгаанаа бичнэ үү", path: ["note"] });

export async function updateReturnRequest(id: string, action: "approve" | "reject" | "complete", note?: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = returnSchema.safeParse({ id, action, note: note || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу өгөгдөл" };
  const v = parsed.data;
  const supabase = await createClient();
  const { data: r, error } = await supabase
    .from("return_requests")
    .update({ status: RETURN_TO[v.action], ...(v.note ? { admin_note: v.note } : {}) })
    .eq("id", v.id)
    .eq("status", RETURN_FROM[v.action])
    .select("id, order_id, user_id, orders(number, phone, user_id)")
    .maybeSingle();
  if (error) return { error: error.message };
  if (!r) return { error: "Төлөв шилжүүлэх боломжгүй" };

  const order = r.orders as unknown as { number: string; phone: string; user_id: string | null } | null;
  if (order && v.action !== "complete") {
    const text =
      v.action === "approve"
        ? `Razor Decor: ${order.number} захиалгын буцаалтын хүсэлт зөвшөөрөгдлөө. Бид тантай удахгүй холбогдоно.`
        : `Razor Decor: ${order.number} захиалгын буцаалтын хүсэлтийг хүлээн авах боломжгүй. Шалтгаан: ${v.note}`;
    await sendSms(order.phone, text).catch((e) => console.error(e));
    const userId = (r.user_id as string | null) ?? order.user_id;
    if (userId) await notifyUser(userId, returnNotification({ orderId: r.order_id, orderNumber: order.number }, v.action === "approve", v.note));
  }
  revalidatePath("/admin/returns");
  revalidatePath(`/admin/returns/${v.id}`);
  revalidatePath(`/account/orders/${r.order_id}`);
  return { ok: true };
}
