"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RECEIPT_BUCKET, categorySchema, costSchema, unitCostSchema } from "./schemas";

/*
 * Costs + unit costs: any staff member (RLS "staff all"); operators record daily expenses.
 * Categories: super_admin only (RLS "super_admin write").
 * All writes use the visitor's session client so RLS stays the source of truth.
 */

type Result = { ok: true } | { error: string };

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Буруу утга";
const idSchema = z.guid();

function revalidateFinance() {
  revalidatePath("/admin/finance");
  revalidatePath("/admin/finance/costs");
}

function dbError(message: string) {
  console.error("[admin-costs]", message);
  if (/violates foreign key/i.test(message)) return "Ангилал олдсонгүй";
  if (/row-level security|permission denied/i.test(message)) return "Эрх хүрэхгүй";
  if (/duplicate key/i.test(message)) return "Ийм код бүртгэлтэй байна";
  return "Хадгалж чадсангүй";
}

async function removeReceipt(path: string | null | undefined) {
  if (!path) return;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(RECEIPT_BUCKET).remove([path]);
  if (error) console.error("[admin-costs] receipt remove", error.message);
}

export async function saveCost(input: unknown): Promise<{ ok: true; id: string } | { error: string }> {
  await requireRole(["operator", "super_admin"]);
  const parsed = costSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  const row = {
    date: v.date,
    category_id: v.categoryId,
    amount: v.amount,
    description: v.description || null,
    vendor: v.vendor || null,
    payment_method: v.paymentMethod,
    is_recurring: v.isRecurring,
    receipt_path: v.receiptPath || null,
  };
  const supabase = await createClient();

  if (v.id) {
    const { data: prev, error: readErr } = await supabase.from("costs").select("receipt_path").eq("id", v.id).maybeSingle();
    if (readErr) return { error: dbError(readErr.message) };
    if (!prev) return { error: "Зардал олдсонгүй" };
    const { error } = await supabase.from("costs").update(row).eq("id", v.id);
    if (error) return { error: dbError(error.message) };
    if (prev.receipt_path && prev.receipt_path !== row.receipt_path) await removeReceipt(prev.receipt_path as string);
    revalidateFinance();
    return { ok: true, id: v.id };
  }

  const { data, error } = await supabase.from("costs").insert(row).select("id").single();
  if (error || !data) return { error: dbError(error?.message ?? "insert failed") };
  revalidateFinance();
  return { ok: true, id: data.id as string };
}

export async function deleteCost(id: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("costs").delete().eq("id", id).select("receipt_path").maybeSingle();
  if (error) return { error: dbError(error.message) };
  if (!data) return { error: "Зардал олдсонгүй" };
  await removeReceipt(data.receipt_path as string | null);
  revalidateFinance();
  return { ok: true };
}

/** Drop a receipt that was uploaded but never attached (form cancelled / replaced before saving). */
export async function discardReceipt(path: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = costSchema.shape.receiptPath.safeParse(path);
  if (!parsed.success || !path) return { error: "Буруу файл" };
  const supabase = await createClient();
  const { count } = await supabase.from("costs").select("id", { count: "exact", head: true }).eq("receipt_path", path);
  if (count) return { ok: true }; // still referenced
  await removeReceipt(path);
  return { ok: true };
}

export async function saveCostCategory(input: unknown): Promise<{ ok: true } | { error: string; field?: "code" }> {
  await requireRole(["super_admin"]);
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  const supabase = await createClient();
  const row = { name: v.name, code: v.code, sort: v.sort, is_active: v.isActive };
  const { error } = v.id
    ? await supabase.from("cost_categories").update(row).eq("id", v.id)
    : await supabase.from("cost_categories").insert(row);
  if (error) return { error: dbError(error.message), field: error.code === "23505" ? "code" : undefined };
  revalidateFinance();
  return { ok: true };
}

export async function setUnitCost(input: unknown): Promise<Result> {
  const profile = await requireRole(["operator", "super_admin"]);
  const parsed = unitCostSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { variantId, costPrice } = parsed.data;
  const supabase = await createClient();
  const { error } =
    costPrice === null
      ? await supabase.from("product_variant_costs").delete().eq("variant_id", variantId)
      : await supabase.from("product_variant_costs").upsert({ variant_id: variantId, cost_price: costPrice, updated_by: profile.id }, { onConflict: "variant_id" });
  if (error) return { error: dbError(error.message) };
  revalidatePath("/admin/finance");
  revalidatePath("/admin/finance/costs/unit");
  return { ok: true };
}
