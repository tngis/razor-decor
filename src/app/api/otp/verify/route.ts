import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/env";
import { hashCode, safeEqualHex, signPhoneToken } from "@/lib/otp";
import { phoneSchema } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  phone: phoneSchema,
  purpose: z.enum(["guest_checkout", "cnc", "track"]),
  code: z.string().regex(/^\d{6}$/, "6 оронтой код оруулна уу"),
});

const MAX_ATTEMPTS = 5;

export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  const { phone, purpose, code } = parsed.data;
  if (!isSupabaseConfigured) return NextResponse.json({ token: "demo" });

  const db = createAdminClient();
  const { data: v } = await db
    .from("phone_verifications")
    .select("id, code_hash, attempts, expires_at, verified_at")
    .eq("phone", phone)
    .eq("purpose", purpose)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!v || v.verified_at) return jsonError("Код илгээгээгүй байна", 400);
  if (new Date(v.expires_at) < new Date()) return jsonError("Кодын хугацаа дууссан. Дахин илгээнэ үү.", 400);
  if (v.attempts >= MAX_ATTEMPTS) return jsonError("Хэт олон буруу оролдлого. Шинэ код авна уу.", 429);

  if (!safeEqualHex(v.code_hash, hashCode(phone, purpose, code))) {
    await db.from("phone_verifications").update({ attempts: v.attempts + 1 }).eq("id", v.id);
    return jsonError("Код буруу байна", 400, { attemptsLeft: MAX_ATTEMPTS - v.attempts - 1 });
  }

  await db.from("phone_verifications").update({ verified_at: new Date().toISOString() }).eq("id", v.id);
  return NextResponse.json({ token: signPhoneToken(phone, purpose) });
}
