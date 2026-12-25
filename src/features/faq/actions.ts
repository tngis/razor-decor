"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sanitizeRichText } from "@/lib/sanitize";
import { createClient } from "@/lib/supabase/server";
import { faqItemSchema, orderWith } from "./schema";

type Result = { ok: true } | { error: string };
type Db = Awaited<ReturnType<typeof createClient>>;
type OrderRow = { id: string; position: number; category: string };

const idSchema = z.guid();
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Буруу утга";

function revalidateFaq() {
  revalidatePath("/help");
  revalidatePath("/admin/faq");
}

const readOrder = (db: Db) => db.from("faq_items").select("id, position, category").order("position").order("created_at").returns<OrderRow[]>();

/** Numbers the questions in the order of `ids`; only the ones that move are written. */
async function writeOrder(db: Db, rows: { id: string; position: number }[], ids: string[]) {
  const moved = rows.map((r) => ({ id: r.id, from: r.position, to: ids.indexOf(r.id) })).filter((r) => r.from !== r.to);
  const results = await Promise.all(moved.map((r) => db.from("faq_items").update({ position: r.to }).eq("id", r.id)));
  return results.find((r) => r.error)?.error ?? null;
}

export async function saveFaqItem(input: unknown): Promise<{ ok: true; id: string } | { error: string }> {
  await requireRole(["operator", "super_admin"]);
  const parsed = faqItemSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  const answer = sanitizeRichText(v.answerHtml);
  if (!answer.trim()) return { error: "Хариулт хоосон байна" };
  const row = { question: v.question, answer_html: answer, category: v.category, is_active: v.isActive };
  const db = await createClient();
  const { data: rows, error: readError } = await readOrder(db);
  if (readError) return { error: readError.message };

  if (v.id) {
    const before = rows.find((r) => r.id === v.id);
    if (!before) return { error: "Энэ асуулт устсан байна" };
    const { error } = await db.from("faq_items").update(row).eq("id", v.id);
    if (error) return { error: error.message };
    // Into another group: last there, and the groups keep their places.
    const orderError = before.category === v.category ? null : await writeOrder(db, rows, orderWith(rows, v.id, v.category));
    revalidateFaq();
    return orderError ? { error: orderError.message } : { ok: true, id: v.id };
  }

  const position = (rows.at(-1)?.position ?? -1) + 1;
  const { data, error } = await db.from("faq_items").insert({ ...row, position }).select("id").single();
  if (error || !data) return { error: error?.message ?? "Хадгалж чадсангүй" };
  revalidateFaq();
  return { ok: true, id: data.id as string };
}

export async function setFaqItemActive(id: string, isActive: boolean): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const db = await createClient();
  const { error } = await db.from("faq_items").update({ is_active: z.boolean().parse(isActive) }).eq("id", id);
  if (error) return { error: error.message };
  revalidateFaq();
  return { ok: true };
}

/** The order of all questions, group after group. */
export async function reorderFaq(ids: string[]): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = z.array(idSchema).max(1000).safeParse(ids);
  if (!parsed.success) return { error: "Буруу утга" };
  const db = await createClient();
  const { data: rows, error } = await readOrder(db);
  if (error) return { error: error.message };
  // The list on the screen may be old: one added since goes last, one deleted since is left out.
  const wanted = [...new Set(parsed.data)].filter((id) => rows.some((r) => r.id === id));
  const failed = await writeOrder(db, rows, [...wanted, ...rows.map((r) => r.id).filter((id) => !wanted.includes(id))]);
  if (failed) return { error: failed.message };
  revalidateFaq();
  return { ok: true };
}

export async function deleteFaqItem(id: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const db = await createClient();
  const { error } = await db.from("faq_items").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateFaq();
  return { ok: true };
}
