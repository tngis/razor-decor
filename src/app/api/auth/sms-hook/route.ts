import { NextResponse } from "next/server";
import { Webhook } from "standardwebhooks";
import { serverEnv } from "@/lib/env";
import { sendSms } from "@/lib/integrations/wesend";

/**
 * Supabase Auth "Send SMS" hook: Supabase generates the OTP for
 * signInWithOtp({ phone }) and calls this endpoint; we deliver it via WeSend.
 * https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook
 */
export async function POST(req: Request) {
  const secret = serverEnv().SUPABASE_AUTH_SMS_HOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "hook not configured" }, { status: 500 });

  const payload = await req.text();
  let event: { user: { phone: string }; sms: { otp: string } };
  try {
    const wh = new Webhook(secret.replace(/^v1,whsec_/, ""));
    event = wh.verify(payload, Object.fromEntries(req.headers)) as typeof event;
  } catch {
    return NextResponse.json({ error: { http_code: 401, message: "invalid signature" } }, { status: 401 });
  }

  try {
    await sendSms(event.user.phone, `Razor Decor нэвтрэх код: ${event.sms.otp}`);
    return NextResponse.json({});
  } catch (e) {
    console.error("sms hook send failed", e);
    return NextResponse.json({ error: { http_code: 502, message: "SMS send failed" } }, { status: 502 });
  }
}
