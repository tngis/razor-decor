import { NextResponse } from "next/server";
import { cncSchema } from "@/features/cnc/schema";
import { jsonError, parseJson } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { notifyAdmins } from "@/lib/integrations/notify";
import { sendSms } from "@/lib/integrations/wesend";
import { signAccess, verifyPhoneToken } from "@/lib/otp";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const parsed = await parseJson(req, cncSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;
  if (!isSupabaseConfigured) return jsonError("Demo горимд хүсэлт илгээх боломжгүй", 503);

  const user = await getCurrentUser();
  if (!user && !verifyPhoneToken(input.phoneToken, input.phone, "cnc")) {
    return jsonError("Утасны дугаараа баталгаажуулна уу", 401);
  }
  if (input.files.some((f) => !f.path.startsWith("cnc_drawing/"))) return jsonError("Файл буруу байна", 422);

  const db = createAdminClient();
  const { data: number, error: numErr } = await db.rpc("next_cnc_number");
  if (numErr) return jsonError("Алдаа гарлаа", 500);

  const { data, error } = await db
    .from("cnc_requests")
    .insert({
      number,
      user_id: user?.id ?? null,
      customer_name: input.customerName,
      phone: input.phone,
      material: input.material,
      thickness_mm: input.thicknessMm ?? null,
      width_mm: input.widthMm ? Math.round(input.widthMm) : null,
      height_mm: input.heightMm ? Math.round(input.heightMm) : null,
      quantity: input.quantity,
      needed_by: input.neededBy || null,
      description: input.description || null,
      files: input.files,
    })
    .select("id, number")
    .single();
  if (error || !data) {
    console.error("cnc insert", error);
    return jsonError("Хүсэлт хадгалж чадсангүй", 500);
  }
  await db.from("cnc_events").insert({ cnc_request_id: data.id, status: "received" });

  const accessToken = signAccess("cnc", data.id);
  await Promise.allSettled([
    notifyAdmins(`🛠 Шинэ CNC хүсэлт ${data.number}\n${input.customerName} · ${input.phone}\n${input.material}, ${input.quantity} ш`),
    sendSms(input.phone, `Razor Decor: ${data.number} CNC хүсэлтийг хүлээн авлаа. 1 ажлын өдөрт үнийн санал илгээнэ.`),
  ]);
  return NextResponse.json({ id: data.id, number: data.number, accessToken });
}
