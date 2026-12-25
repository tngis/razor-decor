"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fromUbInput, saleEventSchema } from "./schema";

type Result = { ok: true } | { error: string };

const STAFF = ["operator", "super_admin"] as const;
const idSchema = z.guid();

function revalidateStorefront() {
  // Product pages/listings cache for up to 5 minutes; refresh them now.
  revalidatePath("/", "layout");
}

/**
 * `seenActive`: whether the event was published as far as the page knows. An old
 * page must not stop an event published since then, nor start one that was
 * stopped; `isActive` in the answer is how it really is.
 */
export async function saveSaleEvent(input: unknown, seenActive: boolean): Promise<{ ok: true; id: string } | { error: string; isActive?: boolean }> {
  await requireRole([...STAFF]);
  const parsed = saleEventSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Буруу утга" };
  const v = parsed.data;
  const startsAt = fromUbInput(v.startsAt);
  const endsAt = fromUbInput(v.endsAt);
  if (!startsAt || !endsAt) return { error: "Огноо буруу байна" };

  const supabase = await createClient();
  const { data: before } = v.id ? await supabase.from("sale_events").select("is_active").eq("id", v.id).maybeSingle() : { data: null };
  if (before && before.is_active !== seenActive) {
    return before.is_active
      ? { error: "Арга хэмжээг энэ хооронд нийтэлсэн байна. Өөрчлөлтөө «Хадгалах» товчоор хадгална уу.", isActive: true }
      : { error: "Арга хэмжээг энэ хооронд зогсоосон байна. Өөрчлөлт тань зогссон хэвээр хадгалагдана.", isActive: false };
  }

  // Chosen variants must belong to their product.
  const variantIds = v.items.flatMap((i) => (i.scope === "variants" ? i.variantIds : []));
  if (variantIds.length) {
    const { data, error } = await supabase.from("product_variants").select("id, product_id").in("id", variantIds);
    if (error) return { error: error.message };
    const owner = new Map((data ?? []).map((r) => [r.id as string, r.product_id as string]));
    for (const i of v.items) {
      if (i.scope !== "variants") continue;
      if (i.variantIds.some((id) => owner.get(id) !== i.productId)) return { error: "Хувилбарын сонголт буруу байна. Хуудсаа сэргээнэ үү." };
    }
  }

  type ItemRow = { product_id?: string; variant_id?: string; discount_type: "percent" | "fixed"; value: number };
  const items = v.items.flatMap((i): ItemRow[] =>
    i.scope === "all"
      ? [{ product_id: i.productId, discount_type: i.discountType, value: i.value }]
      : [...new Set(i.variantIds)].map((variant_id) => ({ variant_id, discount_type: i.discountType, value: i.value })),
  );

  // admin_save_sale_event(): staff check + upsert event + replace items in one transaction.
  const { data, error } = await supabase.rpc("admin_save_sale_event", {
    p: {
      id: v.id ?? null,
      name: v.name,
      description: v.description,
      banner_url: v.bannerUrl,
      starts_at: startsAt,
      ends_at: endsAt,
      is_active: v.isActive,
      priority: v.priority,
      items,
    },
  });
  if (error) {
    console.error("admin_save_sale_event failed", error);
    return { error: error.message.startsWith("EVENT_NOT_FOUND") ? "Арга хэмжээ олдсонгүй" : "Хадгалж чадсангүй" };
  }
  // A draft is saved while it is typed and nobody in the shop sees it: only the list needs to know.
  if (v.isActive || before?.is_active) revalidateStorefront();
  else revalidatePath("/admin/promotions");
  return { ok: true, id: data as string };
}

export async function setSaleEventActive(id: string, isActive: boolean): Promise<Result> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(id).success || typeof isActive !== "boolean") return { error: "Буруу утга" };
  const supabase = await createClient();
  if (isActive) {
    const { count } = await supabase.from("sale_event_items").select("id", { count: "exact", head: true }).eq("event_id", id);
    if (!count) return { error: "Идэвхжүүлэхийн өмнө бараа нэмнэ үү" };
  }
  const { error } = await supabase.from("sale_events").update({ is_active: isActive }).eq("id", id);
  if (error) return { error: error.message };
  revalidateStorefront();
  return { ok: true };
}

/** Deletes an event no order references; otherwise deactivates it (order history keeps its sale_event_id). */
export async function deleteSaleEvent(id: string): Promise<{ ok: true; deactivated: boolean } | { error: string }> {
  await requireRole([...STAFF]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { count, error: cErr } = await supabase
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("sale_event_id", id);
  if (cErr) return { error: cErr.message };
  if (count) {
    const { error } = await supabase.from("sale_events").update({ is_active: false }).eq("id", id);
    if (error) return { error: error.message };
    revalidateStorefront();
    return { ok: true, deactivated: true };
  }
  const { data, error } = await supabase.from("sale_events").delete().eq("id", id).select("banner_url").maybeSingle();
  if (error) {
    // FK (order_items.sale_event_id, ON DELETE RESTRICT) caught an order created meanwhile.
    if (error.code === "23503") {
      await supabase.from("sale_events").update({ is_active: false }).eq("id", id);
      revalidateStorefront();
      return { ok: true, deactivated: true };
    }
    return { error: error.message };
  }
  await removeOwnBanner((data?.banner_url as string | null) ?? null);
  revalidateStorefront();
  return { ok: true, deactivated: false };
}

const PUBLIC_PREFIX = "/storage/v1/object/public/product-images/";

async function removeOwnBanner(url: string | null) {
  if (!url) return;
  const at = url.indexOf(PUBLIC_PREFIX);
  if (at < 0) return;
  const path = decodeURIComponent(url.slice(at + PUBLIC_PREFIX.length));
  if (!path.startsWith("sales/")) return;
  const supabase = await createClient();
  const { count } = await supabase.from("sale_events").select("id", { count: "exact", head: true }).eq("banner_url", url);
  if (!count) await supabase.storage.from("product-images").remove([path]);
}
