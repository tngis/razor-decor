import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/env";
import { sendSms } from "@/lib/integrations/wesend";
import { generateCode, hashCode } from "@/lib/otp";
import { phoneSchema } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({ phone: phoneSchema, purpose: z.enum(["guest_checkout", "cnc", "track"]) });

/** Guest phone verification (checkout, CNC). Signed-in login uses Supabase Auth OTP instead. */
export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  const { phone, purpose } = parsed.data;
  if (!isSupabaseConfigured) return NextResponse.json({ ok: true, demo: true });

  const db = createAdminClient();
  const since = new Date(Date.now() - 60 * 60_000).toISOString();
  const { data: recent } = await db
    .from("phone_verifications")
    .select("created_at")
    .eq("phone", phone)
    .gte("created_at", since)
    .order("created_at", { ascending: false });
  if (recent?.length && Date.now() - new Date(recent[0].created_at).getTime() < 60_000) {
    return jsonError("60 секундын дараа дахин илгээнэ үү", 429);
  }
  if ((recent?.length ?? 0) >= 5) return jsonError("Хэт олон оролдлого. 1 цагийн дараа дахин оролдоно уу.", 429);

  const code = generateCode();
  const { error } = await db.from("phone_verifications").insert({
    phone,
    purpose,
    code_hash: hashCode(phone, purpose, code),
    expires_at: new Date(Date.now() + 5 * 60_000).toISOString(),
  });
  if (error) return jsonError("Алдаа гарлаа", 500);

  try {
    await sendSms(phone, `Razor Decor баталгаажуулах код: ${code}`);
  } catch (e) {
    console.error(e);
    return jsonError("SMS илгээж чадсангүй. Дахин оролдоно уу.", 502);
  }
  return NextResponse.json({ ok: true });
}
