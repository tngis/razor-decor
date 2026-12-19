import "server-only";
import { serverEnv } from "@/lib/env";
import { normalizePhone } from "@/lib/phone";

/**
 * WeSend SMS gateway adapter (https://dev.wesend.mn/docs/en/sms).
 *
 * POST {WESEND_API_URL}/sms with `Authorization: Bearer <key>` and `{ to, text }`.
 * `to` is the 8-digit Mongolian number. WeSend has no sender field for SMS.
 *
 * Keys: WESEND_API_KEY (live, `ws_live_…`) wins; WESEND_TEST_API_KEY (`ws_test_…`) is used
 * when no live key is set, in any environment. A sandbox key runs the same checks and returns
 * the same answers but delivers nothing and charges nothing (`sandbox: true`), so in sandbox
 * the message text (OTP included) is written to the server log: that is the only way to read it.
 * Remove WESEND_TEST_API_KEY once a live key is in place.
 * Without any key (local dev) messages are logged instead of sent.
 */
const DEFAULT_API_URL = "https://api.wesend.mn/v1";

type WesendSmsResponse = {
  id: string;
  status: string;
  parts: number;
  credits: number;
  sandbox: boolean;
  balance?: number;
};

type WesendErrorBody = { error?: { code?: string; message?: string; request_id?: string } };

export class WesendError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message);
    this.name = "WesendError";
  }
}

export async function sendSms(to: string, text: string): Promise<WesendSmsResponse | null> {
  const env = serverEnv();
  const phone = normalizePhone(to);
  const apiKey = env.WESEND_API_KEY || env.WESEND_TEST_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") throw new Error("WeSend is not configured");
    console.info(`[sms:dev] to=${phone} text=${text}`);
    return null;
  }

  const baseUrl = (env.WESEND_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
  const res = await fetch(`${baseUrl}/sms`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ to: phone, text }),
    cache: "no-store",
  });

  const body = (await res.json().catch(() => null)) as (WesendSmsResponse & WesendErrorBody) | null;
  if (!res.ok) {
    const code = body?.error?.code;
    const reqId = res.headers.get("x-request-id") ?? body?.error?.request_id;
    throw new WesendError(
      res.status,
      code,
      `WeSend send failed: ${res.status} ${code ?? ""} ${body?.error?.message ?? ""}`.trim() +
        (reqId ? ` (request ${reqId})` : ""),
    );
  }

  if (body?.sandbox) {
    console.info(`[sms:sandbox] to=${phone} id=${body.id} status=${body.status} text=${text}`);
  }
  return body;
}
