"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SLUG_RE, slugify } from "./slug";

export type ActionResult = { ok: true; message?: string } | { error: string };

const STAFF = ["operator", "super_admin"] as const;

function firstIssue(e: z.ZodError) {
  return e.issues[0]?.message ?? "Буруу утга";
}

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------
const tagSchema = z.object({
  name: z.string().trim().min(1, "Нэр оруулна уу").max(60, "Нэр хэт урт байна"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80, "Slug хэт урт байна")
    .optional()
    .transform((s) => s || undefined)
    .refine((s) => s === undefined || SLUG_RE.test(s), "Slug зөвхөн латин жижиг үсэг, тоо, зураас (-) агуулна"),
});

function tagError(code: string | undefined, message: string) {
  if (code === "23505") return "Ийм slug-тай tag аль хэдийн байна";
  return message;
}

export async function createTag(input: { name: string; slug?: string }): Promise<ActionResult> {
  await requireRole([...STAFF]);
  const parsed = tagSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const slug = parsed.data.slug ?? slugify(parsed.data.name);
  if (!slug) return { error: "Slug үүсгэж чадсангүй. Гараар оруулна уу" };
  const supabase = await createClient();
  const { error } = await supabase.from("tags").insert({ name: parsed.data.name, slug });
  if (error) return { error: tagError(error.code, error.message) };
  revalidatePath("/admin/tags");
  return { ok: true };
}

export async function updateTag(input: { id: string; name: string; slug?: string }): Promise<ActionResult> {
  await requireRole([...STAFF]);
  const parsed = tagSchema.extend({ id: z.guid() }).safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const slug = parsed.data.slug ?? slugify(parsed.data.name);
  if (!slug) return { error: "Slug оруулна уу" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .update({ name: parsed.data.name, slug })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return { error: tagError(error.code, error.message) };
  if (!data?.length) return { error: "Tag олдсонгүй" };
  revalidatePath("/admin/tags");
  return { ok: true };
}

export async function deleteTag(id: string): Promise<ActionResult> {
  await requireRole([...STAFF]);
  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return { error: "Буруу tag" };
  const supabase = await createClient();
  // product_tags rows are removed by ON DELETE CASCADE.
  const { data, error } = await supabase.from("tags").delete().eq("id", parsed.data).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Tag олдсонгүй" };
  revalidatePath("/admin/tags");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
const adjustSchema = z
  .object({
    variantId: z.guid(),
    mode: z.enum(["set", "delta"]),
    value: z.coerce.number().int("Бүхэл тоо оруулна уу").min(-100000).max(100000),
    note: z.string().trim().min(1, "Тайлбар заавал бичнэ үү").max(500, "Тайлбар хэт урт байна"),
    expectedStock: z.coerce.number().int().min(0).optional(),
  })
  .refine((v) => v.mode === "delta" || v.value >= 0, { message: "Үлдэгдэл сөрөг байж болохгүй" })
  .refine((v) => v.mode === "set" || v.value !== 0, { message: "0-ээс өөр тоо оруулна уу" });

function adjustError(message: string): string {
  const [code, arg] = message.split(":");
  switch (code) {
    case "FORBIDDEN":
      return "Эрх хүрэхгүй байна";
    case "NOTE_REQUIRED":
      return "Тайлбар заавал бичнэ үү";
    case "VARIANT_NOT_FOUND":
      return "Variant олдсонгүй";
    case "STOCK_CHANGED":
      return `Үлдэгдэл энэ хооронд өөрчлөгдсөн (одоо ${arg}). Хуудсыг шинэчлээд дахин оролдоно уу`;
    case "NEGATIVE_STOCK":
      return "Үлдэгдэл 0-ээс бага болох боломжгүй";
    case "BELOW_RESERVED":
      return `Төлбөр хүлээж буй захиалгад ${arg} ширхэг түгжигдсэн байна. Үлдэгдэл үүнээс бага болох боломжгүй`;
    case "NO_CHANGE":
      return "Үлдэгдэл өөрчлөгдөхгүй байна";
    default:
      return message;
  }
}

export async function adjustStock(input: {
  variantId: string;
  mode: "set" | "delta";
  value: number;
  note: string;
  expectedStock?: number;
}): Promise<ActionResult> {
  await requireRole([...STAFF]);
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const a = parsed.data;
  // User-bound client: the RPC checks is_staff() and records auth.uid() as created_by.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_adjust_stock", {
    p_variant_id: a.variantId,
    p_mode: a.mode,
    p_value: a.value,
    p_note: a.note,
    p_expected_stock: a.mode === "set" ? (a.expectedStock ?? null) : null,
  });
  if (error) return { error: adjustError(error.message) };
  const row = (Array.isArray(data) ? data[0] : data) as { stock_after: number; delta: number } | undefined;
  revalidatePath("/admin/products");
  return { ok: true, message: row ? `Үлдэгдэл ${row.stock_after} (${row.delta > 0 ? "+" : ""}${row.delta})` : undefined };
}

export type StockHistoryRow = {
  id: number;
  delta: number;
  stockBefore: number;
  stockAfter: number;
  note: string;
  createdAt: string;
  staff: string | null;
};

/** The last few adjustments of one variant, for the stock dialog. */
export async function getStockHistory(variantId: string): Promise<{ ok: true; rows: StockHistoryRow[] } | { error: string }> {
  await requireRole([...STAFF]);
  if (!z.guid().safeParse(variantId).success) return { error: "Variant олдсонгүй" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_adjustments")
    .select("id, delta, stock_before, stock_after, note, created_at, staff:profiles(full_name, phone)")
    .eq("variant_id", variantId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) return { error: "Түүх ачаалж чадсангүй" };
  return {
    ok: true,
    rows: (data ?? []).map((r) => {
      const staff = r.staff as unknown as { full_name: string | null; phone: string | null } | null;
      return {
        id: r.id,
        delta: r.delta,
        stockBefore: r.stock_before,
        stockAfter: r.stock_after,
        note: r.note,
        createdAt: r.created_at,
        staff: staff?.full_name || staff?.phone || null,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Reservations
// ---------------------------------------------------------------------------

/** Runs the same job pg_cron runs: cancels unpaid orders whose reservations expired. */
export async function runReservationExpiry(): Promise<ActionResult> {
  await requireRole([...STAFF]);
  // release_expired_reservations is executable by service_role only.
  const db = createAdminClient();
  const { data, error } = await db.rpc("release_expired_reservations");
  if (error) return { error: error.message };
  const n = typeof data === "number" ? data : 0;
  revalidatePath("/admin/reservations");
  revalidatePath("/admin/orders");
  return { ok: true, message: n ? `${n} захиалга цуцалж, нөөцийг буцаалаа` : "Хугацаа дууссан захиалга алга (эсвэл төлбөр шалгагдаж байна)" };
}

const cancelSchema = z.object({
  orderId: z.guid(),
  reason: z.string().trim().max(300).optional(),
});

/** Cancels one unpaid order via staff_set_order_status -> cancel_order (releases its reservations). */
export async function cancelUnpaidOrder(input: { orderId: string; reason?: string }): Promise<ActionResult> {
  await requireRole([...STAFF]);
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { data: o } = await supabase.from("orders").select("status").eq("id", parsed.data.orderId).single();
  if (!o) return { error: "Захиалга олдсонгүй" };
  if (o.status !== "pending_payment") return { error: "Зөвхөн төлбөр хүлээж буй захиалгыг цуцална" };
  const { error } = await supabase.rpc("staff_set_order_status", {
    p_order_id: parsed.data.orderId,
    p_status: "cancelled",
    p_note: parsed.data.reason || "Админ нөөцийг суллав",
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/reservations");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${parsed.data.orderId}`);
  return { ok: true, message: "Захиалга цуцлагдаж, нөөц суллагдлаа" };
}
