import "server-only";
import { serverEnv } from "@/lib/env";

/**
 * QPay merchant API v2.
 * Docs: https://qpay-docs.vercel.app/api-reference
 * We never trust the callback alone: every "paid" decision is confirmed with /v2/payment/check.
 */

type Token = { accessToken: string; expiresAt: number };
let token: Token | null = null;

function qpayCredentials() {
  const { QPAY_CLIENT_ID, QPAY_CLIENT_SECRET, QPAY_INVOICE_CODE } = serverEnv();
  if (!QPAY_CLIENT_ID || !QPAY_CLIENT_SECRET || !QPAY_INVOICE_CODE) {
    throw new Error("QPay is not configured: set QPAY_CLIENT_ID, QPAY_CLIENT_SECRET and QPAY_INVOICE_CODE");
  }
  return { clientId: QPAY_CLIENT_ID, clientSecret: QPAY_CLIENT_SECRET, invoiceCode: QPAY_INVOICE_CODE };
}

async function getToken(): Promise<string> {
  if (token && token.expiresAt > Date.now() + 30_000) return token.accessToken;
  const env = serverEnv();
  const { clientId, clientSecret } = qpayCredentials();
  const res = await fetch(`${env.QPAY_BASE_URL}/v2/auth/token`, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`QPay auth failed: ${res.status}`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { accessToken: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return token.accessToken;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const env = serverEnv();
  const res = await fetch(`${env.QPAY_BASE_URL}${path}`, {
    ...init,
    headers: { "content-type": "application/json", authorization: `Bearer ${await getToken()}`, ...init.headers },
    cache: "no-store",
  });
  if (res.status === 401) token = null;
  if (!res.ok) throw new Error(`QPay ${path} failed: ${res.status} ${await res.text().catch(() => "")}`);
  return (await res.json()) as T;
}

export type QPayInvoice = {
  invoice_id: string;
  qr_text: string;
  qr_image: string;
  qPay_shortUrl?: string;
  urls: { name: string; description: string; logo: string; link: string }[];
};

export function createInvoice(input: {
  senderInvoiceNo: string;
  receiverCode: string;
  description: string;
  amount: number;
  callbackUrl: string;
}) {
  return call<QPayInvoice>("/v2/invoice", {
    method: "POST",
    body: JSON.stringify({
      invoice_code: qpayCredentials().invoiceCode,
      sender_invoice_no: input.senderInvoiceNo,
      invoice_receiver_code: input.receiverCode,
      invoice_description: input.description,
      amount: input.amount,
      callback_url: input.callbackUrl,
    }),
  });
}

export type QPayCheck = {
  count: number;
  paid_amount: number;
  rows: { payment_id: string; payment_status: string; payment_amount: string | number; payment_currency: string }[];
};

export function checkInvoicePayment(invoiceId: string) {
  return call<QPayCheck>("/v2/payment/check", {
    method: "POST",
    body: JSON.stringify({ object_type: "INVOICE", object_id: invoiceId, offset: { page_number: 1, page_limit: 100 } }),
  });
}

export function cancelInvoice(invoiceId: string) {
  return call<unknown>(`/v2/invoice/${invoiceId}`, { method: "DELETE" });
}

/** Paid in full, according to QPay. */
export function isPaidInFull(check: QPayCheck, amount: number) {
  const paid = check.rows
    .filter((r) => r.payment_status === "PAID")
    .reduce((s, r) => s + Number(r.payment_amount), 0);
  return paid >= amount;
}
