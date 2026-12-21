"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sendSms } from "@/lib/integrations/wesend";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { MAX_BROADCAST_RECIPIENTS, parsePhoneList, segmentSchema, type Segment, type StoredSegment } from "./segments";
import { smsInfo } from "./sms";

type Recipients = { phones: string[]; optedOut: number; invalid: number } | { error: string };

const PAGE = 1000;
const CONCURRENCY = 5;
const PROGRESS_EVERY = 100;

/** Resolve a segment to phone numbers. RPCs check is_super_admin() via the session. */
async function resolveRecipients(segment: Segment): Promise<Recipients> {
  const supabase = await createClient();

  if (segment.type === "list") {
    const { phones, invalid } = parsePhoneList(segment.phones);
    if (!phones.length) return { phones: [], optedOut: 0, invalid };
    const { data, error } = await supabase.rpc("admin_opted_out_phones", { p_phones: phones });
    if (error) return { error: rpcError(error.message) };
    const blocked = new Set(((data ?? []) as { phone: string }[]).map((r) => r.phone));
    return { phones: phones.filter((p) => !blocked.has(p)), optedOut: blocked.size, invalid };
  }

  const phones: string[] = [];
  // PostgREST caps rows per response, so page through the (ordered) result.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .rpc("admin_broadcast_recipients", { p_segment: segment.type, p_days: segment.type === "recent" ? segment.days : 30 })
      .range(from, from + PAGE - 1);
    if (error) return { error: rpcError(error.message) };
    const rows = (data ?? []) as { phone: string }[];
    phones.push(...rows.map((r) => r.phone));
    if (rows.length < PAGE || phones.length > MAX_BROADCAST_RECIPIENTS) break;
  }
  return { phones, optedOut: 0, invalid: 0 };
}

function rpcError(message: string) {
  console.error("[broadcast]", message);
  return /function .* does not exist|Could not find the function/i.test(message)
    ? "20261219000015 migration хэрэгжээгүй байна."
    : "Хүлээн авагчдыг тодорхойлоход алдаа гарлаа.";
}

export async function previewBroadcast(input: Segment) {
  await requireRole(["super_admin"]);
  const parsed = segmentSchema.safeParse(input);
  if (!parsed.success) return { error: "Буруу сегмент" };
  const r = await resolveRecipients(parsed.data);
  if ("error" in r) return { error: r.error };
  return { count: r.phones.length, optedOut: r.optedOut, invalid: r.invalid, overLimit: r.phones.length > MAX_BROADCAST_RECIPIENTS };
}

const sendSchema = z.object({
  id: z.guid(),
  segment: segmentSchema,
  text: z.string().trim().min(1, "Мессеж хоосон байна").max(1000),
  expectedCount: z.number().int().min(1),
  confirmed: z.literal(true),
});

export async function sendBroadcast(input: z.input<typeof sendSchema>) {
  const profile = await requireRole(["super_admin"]);
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу өгөгдөл" };
  const { id, segment, text, expectedCount } = parsed.data;

  const info = smsInfo(text);
  if (info.tooLong) return { error: `Мессеж хэт урт байна (${info.parts} хэсэг, дээд тал нь 4)` };

  const r = await resolveRecipients(segment);
  if ("error" in r) return { error: r.error };
  const phones = r.phones;
  if (!phones.length) return { error: "Хүлээн авагч алга" };
  if (phones.length > MAX_BROADCAST_RECIPIENTS) return { error: `Нэг удаад ${MAX_BROADCAST_RECIPIENTS}-аас ихгүй хүлээн авагч` };
  if (phones.length !== expectedCount) {
    return { error: `Хүлээн авагчийн тоо өөрчлөгдсөн (${expectedCount} → ${phones.length}). Дахин шалгаад баталгаажуулна уу.` };
  }

  const stored: StoredSegment = segment.type === "list" ? { type: "list", count: phones.length } : segment;
  const db = createAdminClient();
  // The client-generated id makes a double submit fail on the primary key instead of sending twice.
  const { error: insErr } = await db.from("broadcasts").insert({
    id,
    created_by: profile.id,
    segment: stored,
    text,
    recipient_count: phones.length,
    sms_parts: info.parts,
    status: "sending",
  });
  if (insErr) {
    console.error("[broadcast] insert", insErr.message);
    return { error: insErr.code === "23505" ? "Энэ мэдэгдэл аль хэдийн илгээгдсэн" : "Мэдэгдэл хадгалахад алдаа гарлаа" };
  }

  let sent = 0;
  let failed = 0;
  let lastError: string | null = null;
  for (let i = 0; i < phones.length; i += CONCURRENCY) {
    const batch = phones.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (phone) => {
        try {
          await sendSms(phone, text);
          sent += 1;
        } catch (e) {
          failed += 1;
          lastError = e instanceof Error ? e.message.slice(0, 500) : String(e);
          console.error(`[broadcast] ${id} to=${phone}`, lastError);
        }
      }),
    );
    if ((i + CONCURRENCY) % PROGRESS_EVERY < CONCURRENCY && i + CONCURRENCY < phones.length) {
      await db.from("broadcasts").update({ sent_count: sent, failed_count: failed }).eq("id", id);
    }
  }

  const status = failed === 0 ? "sent" : sent === 0 ? "failed" : "partial";
  await db
    .from("broadcasts")
    .update({ sent_count: sent, failed_count: failed, status, error: lastError, finished_at: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/admin/broadcasts");
  return { ok: true as const, sent, failed };
}
