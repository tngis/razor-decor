"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sanitizeRichText } from "@/lib/sanitize";
import { createClient } from "@/lib/supabase/server";
import { faqItemSchema } from "./schema";

type Result = { ok: true } | { error: string };

const idSchema = z.uuid();
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Буруу утга";

function revalidateFaq() {
  revalidatePath("/help");
  revalidatePath("/admin/faq");
}

export async function saveFaqItem(input: unknown): Promise<{ ok: true; id: string } | { error: string }> {
  await requireRole(["operator", "super_admin"]);
  const parsed = faqItemSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  const answer = sanitizeRichText(v.answerHtml);
  if (!answer.trim()) return { error: "Хариулт хоосон байна" };
  const row = { question: v.question, answer_html: answer, category: v.category, is_active: v.isActive };
  const supabase = await createClient();
  if (v.id) {
    const { error } = await supabase.from("faq_items").update(row).eq("id", v.id);
    if (error) return { error: error.message };
    revalidateFaq();
    return { ok: true, id: v.id };
  }
  const { data: last } = await supabase.from("faq_items").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("faq_items")
    .insert({ ...row, position: (last?.position ?? -1) + 1 })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "Хадгалж чадсангүй" };
  revalidateFaq();
  return { ok: true, id: data.id as string };
}

export async function setFaqItemActive(id: string, isActive: boolean): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { error } = await supabase.from("faq_items").update({ is_active: z.boolean().parse(isActive) }).eq("id", id);
  if (error) return { error: error.message };
  revalidateFaq();
  return { ok: true };
}

/** Moves an item up/down within its category, renumbering all positions. */
export async function moveFaqItem(id: string, direction: "up" | "down"): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success || !["up", "down"].includes(direction)) return { error: "Буруу утга" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("faq_items").select("id, position, category").order("position").order("created_at");
  if (error || !data) return { error: error?.message ?? "Алдаа" };
  const rows = data as { id: string; position: number; category: string }[];
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return { ok: true };
  const sameGroup = rows.map((r, idx) => ({ r, idx })).filter(({ r }) => r.category === rows[i].category);
  const g = sameGroup.findIndex(({ r }) => r.id === id);
  const target = sameGroup[direction === "up" ? g - 1 : g + 1];
  if (!target) return { ok: true };
  const ordered = [...rows];
  [ordered[i], ordered[target.idx]] = [ordered[target.idx], ordered[i]];
  for (const [position, r] of ordered.entries()) {
    if (r.position === position) continue;
    const { error: e } = await supabase.from("faq_items").update({ position }).eq("id", r.id);
    if (e) return { error: e.message };
  }
  revalidateFaq();
  return { ok: true };
}

/** Moves a whole category block before/after its neighbouring category. */
export async function moveFaqCategory(category: string, direction: "up" | "down"): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const name = z.string().trim().min(1).max(60).safeParse(category);
  if (!name.success || !["up", "down"].includes(direction)) return { error: "Буруу утга" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("faq_items").select("id, position, category").order("position").order("created_at");
  if (error || !data) return { error: error?.message ?? "Алдаа" };
  const rows = data as { id: string; position: number; category: string }[];
  const order = [...new Set(rows.map((r) => r.category))];
  const i = order.indexOf(name.data);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= order.length) return { ok: true };
  [order[i], order[j]] = [order[j], order[i]];
  const ordered = order.flatMap((c) => rows.filter((r) => r.category === c));
  for (const [position, r] of ordered.entries()) {
    if (r.position === position) continue;
    const { error: e } = await supabase.from("faq_items").update({ position }).eq("id", r.id);
    if (e) return { error: e.message };
  }
  revalidateFaq();
  return { ok: true };
}

export async function deleteFaqItem(id: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { error } = await supabase.from("faq_items").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateFaq();
  return { ok: true };
}
