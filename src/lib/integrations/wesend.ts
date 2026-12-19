import "server-only";
import { serverEnv } from "@/lib/env";
import { normalizePhone } from "@/lib/phone";

/**
 * WeSend SMS gateway adapter. The request shape follows WeSend's HTTP API as
 * configured via WESEND_API_URL / WESEND_API_KEY / WESEND_SENDER.
 * TODO(wesend): confirm the exact endpoint, auth header and body with WeSend's docs.
 * Without credentials (local dev) messages are logged instead of sent.
 */
export async function sendSms(to: string, text: string): Promise<void> {
  const env = serverEnv();
  const phone = normalizePhone(to);
  if (!env.WESEND_API_URL || !env.WESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("WeSend is not configured");
    console.info(`[sms:dev] to=${phone} text=${text}`);
    return;
  }
  const res = await fetch(env.WESEND_API_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.WESEND_API_KEY}` },
    body: JSON.stringify({ to: phone, from: env.WESEND_SENDER, text }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`WeSend send failed: ${res.status}`);
}
