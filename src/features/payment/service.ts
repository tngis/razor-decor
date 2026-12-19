import "server-only";
import { randomUUID } from "node:crypto";
import { env, serverEnv } from "@/lib/env";
import { cancelInvoice, checkInvoicePayment, createInvoice, isPaidInFull } from "@/lib/integrations/qpay";
import { notifyAdmins, orderPaidMessage } from "@/lib/integrations/notify";
import { sendSms } from "@/lib/integrations/wesend";
import { signAccess } from "@/lib/otp";
import { createAdminClient } from "@/lib/supabase/admin";
import { cncNotification, orderNotification } from "@/features/notifications/messages";
import { notifyUser } from "@/features/notifications/server";

type PaymentRow = {
  id: string;
  order_id: string | null;
  cnc_request_id: string | null;
  invoice_id: string | null;
  amount: number;
  status: "pending" | "paid" | "expired" | "cancelled" | "failed";
  qr_text: string | null;
  qr_image: string | null;
  deeplinks: { name: string; description: string; logo: string; link: string }[];
  expires_at: string | null;
};

const INVOICE_TTL_MIN = 30;

export type PaymentView = {
  paymentId: string;
  status: PaymentRow["status"];
  amount: number;
  qrImage: string | null;
  qrText: string | null;
  deeplinks: PaymentRow["deeplinks"];
  expiresAt: string | null;
};

const view = (p: PaymentRow): PaymentView => ({
  paymentId: p.id,
  status: p.status,
  amount: p.amount,
  qrImage: p.qr_image,
  qrText: p.qr_text,
  deeplinks: p.deeplinks ?? [],
  expiresAt: p.expires_at,
});

/** Returns the open invoice for an order, creating one if needed. */
export async function ensureOrderInvoice(orderId: string): Promise<PaymentView> {
  const db = createAdminClient();
  const { data: order, error } = await db
    .from("orders")
    .select("id, number, total, status, phone")
    .eq("id", orderId)
    .single();
  if (error || !order) throw new Error("ORDER_NOT_FOUND");
  if (order.status !== "pending_payment") throw new Error("ORDER_NOT_PAYABLE");

  const { data: existing } = await db
    .from("payments")
    .select("*")
    .eq("order_id", orderId)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PaymentRow>();
  if (existing && existing.amount === order.total) return view(existing);

  return createPayment({ orderId, amount: order.total, description: `Razor Decor ${order.number}`, receiver: order.phone });
}

export async function ensureCncInvoice(cncId: string): Promise<PaymentView> {
  const db = createAdminClient();
  const { data: c } = await db
    .from("cnc_requests")
    .select("id, number, status, quote_amount, quote_valid_until, phone")
    .eq("id", cncId)
    .single();
  if (!c || c.status !== "quoted" || !c.quote_amount) throw new Error("CNC_NOT_PAYABLE");
  if (c.quote_valid_until && new Date(c.quote_valid_until) < new Date()) throw new Error("CNC_QUOTE_EXPIRED");

  const { data: existing } = await db
    .from("payments")
    .select("*")
    .eq("cnc_request_id", cncId)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle<PaymentRow>();
  if (existing && existing.amount === c.quote_amount) return view(existing);

  return createPayment({ cncId, amount: c.quote_amount, description: `Razor Decor ${c.number}`, receiver: c.phone });
}

async function createPayment(input: {
  orderId?: string;
  cncId?: string;
  amount: number;
  description: string;
  receiver: string;
}): Promise<PaymentView> {
  const db = createAdminClient();
  const paymentId = randomUUID();
  const senderInvoiceNo = paymentId.replace(/-/g, "").slice(0, 20);
  const callbackUrl = `${env.NEXT_PUBLIC_SITE_URL}/api/qpay/callback?payment=${paymentId}&s=${serverEnv().QPAY_CALLBACK_SECRET}`;

  const invoice = await createInvoice({
    senderInvoiceNo,
    receiverCode: input.receiver,
    description: input.description,
    amount: input.amount,
    callbackUrl,
  });

  const row = {
    id: paymentId,
    order_id: input.orderId ?? null,
    cnc_request_id: input.cncId ?? null,
    sender_invoice_no: senderInvoiceNo,
    invoice_id: invoice.invoice_id,
    amount: input.amount,
    qr_text: invoice.qr_text,
    qr_image: invoice.qr_image,
    deeplinks: invoice.urls ?? [],
    expires_at: new Date(Date.now() + INVOICE_TTL_MIN * 60_000).toISOString(),
  };
  const { data, error } = await db.from("payments").insert(row).select("*").single<PaymentRow>();
  if (error || !data) {
    await cancelInvoice(invoice.invoice_id).catch(() => undefined);
    throw error ?? new Error("PAYMENT_INSERT_FAILED");
  }
  return view(data);
}

/**
 * Asks QPay whether a payment is complete and, if so, runs the paid
 * transition exactly once (the RPCs are idempotent). Safe to call from the
 * callback, the polling endpoint and the reconcile cron at the same time.
 */
export async function confirmPayment(paymentId: string): Promise<PaymentRow["status"]> {
  const db = createAdminClient();
  const { data: p } = await db.from("payments").select("*").eq("id", paymentId).single<PaymentRow>();
  if (!p) throw new Error("PAYMENT_NOT_FOUND");
  if (p.status !== "pending" || !p.invoice_id) return p.status;

  const check = await checkInvoicePayment(p.invoice_id);
  if (!isPaidInFull(check, p.amount)) {
    if (p.expires_at && new Date(p.expires_at) < new Date()) {
      await db.from("payments").update({ status: "expired" }).eq("id", p.id).eq("status", "pending");
      return "expired";
    }
    return "pending";
  }

  await db.from("payments").update({ raw: check, provider_payment_id: check.rows[0]?.payment_id }).eq("id", p.id);

  if (p.order_id) {
    const { data: changed, error } = await db.rpc("mark_order_paid", { p_order_id: p.order_id, p_payment_id: p.id });
    if (error) throw error;
    if (changed) await afterOrderPaid(p.order_id);
  } else if (p.cnc_request_id) {
    const { data: changed, error } = await db.rpc("mark_cnc_paid", { p_cnc_id: p.cnc_request_id, p_payment_id: p.id });
    if (error) throw error;
    if (changed) await afterCncPaid(p.cnc_request_id);
  }
  return "paid";
}

async function afterOrderPaid(orderId: string) {
  const db = createAdminClient();
  const { data: o } = await db.from("orders").select("id, number, total, customer_name, phone, user_id").eq("id", orderId).single();
  if (!o) return;
  const link = `${env.NEXT_PUBLIC_SITE_URL}/order/${o.id}/success?t=${signAccess("order", o.id)}`;
  await Promise.allSettled([
    sendSms(o.phone, `Razor Decor: ${o.number} захиалгын төлбөр төлөгдлөө. Явц: ${link}`),
    notifyAdmins(orderPaidMessage(o)),
    notifyOrderPaid(o),
  ]);
}

async function notifyOrderPaid(o: { id: string; number: string; user_id: string | null }) {
  const notice = orderNotification(o, "paid");
  if (o.user_id && notice) await notifyUser(o.user_id, notice);
}

async function afterCncPaid(cncId: string) {
  const { data: c } = await createAdminClient().from("cnc_requests").select("id, number, user_id").eq("id", cncId).single();
  const notice = c ? cncNotification(c, "paid") : null;
  if (c?.user_id && notice) await notifyUser(c.user_id, notice);
}
