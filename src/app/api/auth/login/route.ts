import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/env";
import { PASSCODE_RE, passcodeToPassword } from "@/lib/passcode";
import { phoneSchema, toE164 } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ phone: phoneSchema, passcode: z.string().regex(PASSCODE_RE, "4 оронтой нууц кодоо оруулна уу") });

type Gate = { locked_minutes?: number; left?: number };

const locked = (minutes: number) =>
  jsonError(`Хэт олон буруу оролдлого. ${minutes >= 60 ? `${Math.ceil(minutes / 60)} цагийн` : `${minutes} минутын`} дараа дахин оролдоно уу, эсвэл нууц кодоо сэргээнэ үү.`, 429);

/**
 * Phone + passcode sign-in. Wrong tries are counted per phone (5, then a lock
 * that doubles) and per address, against one common passcode tried on many phones.
 */
export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  if (!isSupabaseConfigured) return jsonError("Demo горим: Supabase тохируулаагүй байна", 503);
  const { phone, passcode } = parsed.data;

  const db = createAdminClient();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const keys = { phone: `phone:${phone}`, ip: `ip:${ip}` };

  const byIp = await db.rpc("login_attempt_begin", { p_key: keys.ip, p_max: 30, p_lock_minutes: 60, p_forget: "1 hour" });
  const byPhone = byIp.error || byIp.data?.locked_minutes ? null : await db.rpc("login_attempt_begin", { p_key: keys.phone, p_max: 5, p_lock_minutes: 15, p_forget: "30 days" });
  // Without the counter there is no protection against guessing: refuse.
  if (byIp.error || byPhone?.error) {
    console.error("login attempt counter failed", byIp.error ?? byPhone?.error);
    return jsonError("Алдаа гарлаа. Дахин оролдоно уу.", 500);
  }
  const gate = (byPhone?.data ?? byIp.data) as Gate;
  if (gate.locked_minutes) return locked(gate.locked_minutes);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ phone: toE164(phone), password: passcodeToPassword(passcode) });
  if (error) {
    if (error.code === "user_banned") return jsonError("Таны бүртгэл хаагдсан байна. Бидэнтэй холбогдоно уу.", 403);
    if (error.code !== "invalid_credentials") {
      console.error("passcode sign-in failed", error);
      return jsonError("Нэвтэрч чадсангүй. Дахин оролдоно уу.", 502);
    }
    if (!gate.left) return locked(15);
    // The same answer whether the number is unknown, has no passcode yet, or the passcode is wrong.
    return jsonError(`Дугаар эсвэл нууц код буруу байна. ${gate.left} оролдлого үлдлээ.`, 401);
  }

  await db.rpc("login_attempt_ok", { p_phone_key: keys.phone, p_ip_key: keys.ip });
  return NextResponse.json({ ok: true });
}
