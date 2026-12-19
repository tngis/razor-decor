import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/env";
import { signAccess } from "@/lib/otp";
import { phoneSchema } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  phone: phoneSchema,
  number: z.string().trim().toUpperCase().regex(/^(RD|CNC)-\d{6}-\d{4,5}$/, "Захиалгын дугаар буруу байна"),
});

/** Guest lookup: phone + order number -> link with an access token. */
export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  if (!isSupabaseConfigured) return jsonError("Захиалга олдсонгүй", 404);
  const { phone, number } = parsed.data;
  const db = createAdminClient();
  const isCnc = number.startsWith("CNC");
  const { data } = await db
    .from(isCnc ? "cnc_requests" : "orders")
    .select("id")
    .eq("number", number)
    .eq("phone", phone)
    .maybeSingle();
  // Same response time & message whether the number or the phone was wrong.
  if (!data) return jsonError("Захиалга олдсонгүй. Дугаар, утсаа шалгана уу.", 404);
  const url = isCnc ? `/account/cnc/${data.id}?t=${signAccess("cnc", data.id)}` : `/track/${data.id}?t=${signAccess("order", data.id)}`;
  return NextResponse.json({ url });
}
