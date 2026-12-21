"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The customer cancels their own order. Allowed only while it is unpaid
 * (Vonscent rule); paid orders are cancelled by staff, who handle the refund.
 */
export async function cancelMyOrder(orderId: string): Promise<{ ok: true } | { error: string }> {
  const profile = await requireProfile();
  if (!z.guid().safeParse(orderId).success) return { error: "Буруу захиалга" };
  const db = createAdminClient();
  const { data: o } = await db.from("orders").select("user_id, status").eq("id", orderId).maybeSingle();
  if (!o || o.user_id !== profile.id) return { error: "Захиалга олдсонгүй" };
  if (o.status !== "pending_payment") return { error: "Төлбөр төлөгдсөн захиалгыг цуцлах боломжгүй. Утсаар холбогдоно уу." };
  const { data: ok, error } = await db.rpc("cancel_order", { p_order_id: orderId, p_reason: "Хэрэглэгч цуцалсан" });
  if (error || !ok) return { error: "Цуцалж чадсангүй. Дахин оролдоно уу." };
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${orderId}`);
  return { ok: true };
}
