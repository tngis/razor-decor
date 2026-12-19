import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/env";
import { notifyAdmins } from "@/lib/integrations/notify";
import { phoneSchema } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  type: z.enum(["custom_size", "wholesale"]),
  name: z.string().trim().min(2, "Нэрээ оруулна уу").max(80),
  organization: z.string().trim().max(120).optional(),
  phone: phoneSchema,
  description: z.string().trim().min(10, "Дэлгэрэнгүй тайлбар бичнэ үү").max(3000),
  files: z.array(z.object({ path: z.string().startsWith("custom_request/"), name: z.string(), size: z.number(), type: z.string() })).max(5).default([]),
  website: z.string().max(0).optional(), // honeypot
});

export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  if (!isSupabaseConfigured) return jsonError("Demo горимд илгээх боломжгүй", 503);
  const { website, ...input } = parsed.data;
  if (website) return NextResponse.json({ ok: true }); // bot filled the honeypot
  const { error } = await createAdminClient().from("custom_requests").insert(input);
  if (error) return jsonError("Хүсэлт хадгалж чадсангүй", 500);
  await notifyAdmins(`📐 ${input.type === "wholesale" ? "Бөөний" : "Захиалгат"} хүсэлт\n${input.name}${input.organization ? ` (${input.organization})` : ""} · ${input.phone}`);
  return NextResponse.json({ ok: true });
}
