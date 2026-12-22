import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/env";
import { hasFreshOtp, PASSCODE_RE, passcodeToPassword } from "@/lib/passcode";
import { normalizePhone, toE164 } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  passcode: z.string().regex(PASSCODE_RE, "Нууц код 4 оронтой байна"),
  fullName: z.string().trim().min(2, "Нэрээ оруулна уу").max(120).optional(),
});

/** Sets the passcode, for a new or an existing account, right after the phone was proved with an SMS code. */
export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  if (!isSupabaseConfigured) return jsonError("Demo горим: Supabase тохируулаагүй байна", 503);
  const { passcode, fullName } = parsed.data;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || !claims.phone || !hasFreshOtp(claims.amr)) {
    return jsonError("Баталгаажуулалтын хугацаа дууссан. Дугаараа дахин баталгаажуулна уу.", 401, { code: "OTP_REQUIRED" });
  }

  const db = createAdminClient();
  const phone = normalizePhone(claims.phone);
  const password = passcodeToPassword(passcode);
  if (fullName) {
    const { error } = await db.from("profiles").update({ full_name: fullName }).eq("id", claims.sub);
    if (error) return jsonError("Хадгалж чадсангүй. Дахин оролдоно уу.", 500);
  }
  const { error } = await db.auth.admin.updateUserById(claims.sub, { password });
  if (error) {
    console.error("set passcode failed", error);
    return jsonError("Хадгалж чадсангүй. Дахин оролдоно уу.", 500);
  }
  // Proved by SMS: lifts a lock left by someone guessing.
  await db.rpc("login_attempt_ok", { p_phone_key: `phone:${phone}` });

  // The password change signs every device out, this one included.
  const { error: signInError } = await supabase.auth.signInWithPassword({ phone: toE164(phone), password });
  if (signInError) return jsonError("Нууц код хадгалагдлаа. Шинэ кодоороо нэвтэрнэ үү.", 500, { code: "SIGN_IN" });
  return NextResponse.json({ ok: true });
}
