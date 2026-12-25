"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { DELIVERY_BLACKOUT_KEY, deliveryBlackoutSchema } from "@/lib/delivery";
import { shippingSettingsSchema } from "@/lib/geo/zone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { homeSectionsSchema } from "./home-sections";
import {
  fromUbInput,
  heroSlideSchema,
  reservationSettingsSchema,
  storeSettingsSchema,
} from "./schemas";

type Result = { ok: true } | { error: string };

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Буруу утга";

function revalidateHome() {
  revalidatePath("/");
  revalidatePath("/admin/hero");
}

/* ------------------------------------------------------------------ */
/* Hero slides (RLS: staff write)                                       */
/* ------------------------------------------------------------------ */

export async function saveHeroSlide(input: unknown): Promise<{ ok: true; id: string } | { error: string }> {
  await requireRole(["operator", "super_admin"]);
  const parsed = heroSlideSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  const row = {
    title: v.title,
    subtitle: v.subtitle || null,
    image_url: v.imageUrl || null,
    cta_label: v.ctaLabel || null,
    cta_href: v.ctaHref || null,
    is_active: v.isActive,
    starts_at: fromUbInput(v.startsAt),
    ends_at: fromUbInput(v.endsAt),
  };
  const supabase = await createClient();
  if (v.id) {
    const { error } = await supabase.from("hero_slides").update(row).eq("id", v.id);
    if (error) return { error: error.message };
    revalidateHome();
    revalidatePath(`/admin/hero/${v.id}`);
    return { ok: true, id: v.id };
  }
  const { data: last } = await supabase.from("hero_slides").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("hero_slides")
    .insert({ ...row, position: (last?.position ?? -1) + 1 })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "Хадгалж чадсангүй" };
  revalidateHome();
  return { ok: true, id: data.id as string };
}

const idSchema = z.guid();

export async function setHeroSlideActive(id: string, isActive: boolean): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { error } = await supabase.from("hero_slides").update({ is_active: z.boolean().parse(isActive) }).eq("id", id);
  if (error) return { error: error.message };
  revalidateHome();
  return { ok: true };
}

/** The first live slide is the card on the left, the others take turns on the right. */
export async function reorderHeroSlides(ids: string[]): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = z.array(idSchema).max(500).safeParse(ids);
  if (!parsed.success) return { error: "Буруу утга" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("hero_slides").select("id, position").order("position").order("id");
  if (error || !data) return { error: error?.message ?? "Алдаа" };
  // The list on the screen may be old: one added since goes last, one deleted since is left out.
  const all = data.map((r) => r.id as string);
  const wanted = [...new Set(parsed.data)].filter((id) => all.includes(id));
  const order = [...wanted, ...all.filter((id) => !wanted.includes(id))];
  const moved = data.map((r) => ({ id: r.id as string, from: r.position as number, to: order.indexOf(r.id as string) })).filter((r) => r.from !== r.to);
  const results = await Promise.all(moved.map((r) => supabase.from("hero_slides").update({ position: r.to }).eq("id", r.id)));
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: failed.error.message };
  revalidateHome();
  return { ok: true };
}

const HERO_PREFIX = "/storage/v1/object/public/product-images/";

export async function deleteHeroSlide(id: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("hero_slides").delete().eq("id", id).select("image_url").maybeSingle();
  if (error) return { error: error.message };
  // Remove the uploaded image if it was one of ours (best effort).
  const url = (data?.image_url as string | null) ?? "";
  const at = url.indexOf(HERO_PREFIX);
  if (at >= 0) {
    const path = decodeURIComponent(url.slice(at + HERO_PREFIX.length));
    if (path.startsWith("hero/")) {
      const { count } = await supabase.from("hero_slides").select("id", { count: "exact", head: true }).eq("image_url", url);
      if (!count) await supabase.storage.from("product-images").remove([path]);
    }
  }
  revalidateHome();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Home sections                                                        */
/* Operators manage marketing content too, while RLS lets only          */
/* super_admin write settings, so this one key is written with the      */
/* service-role client after the role check.                            */
/* ------------------------------------------------------------------ */

export async function saveHomeSections(input: unknown): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const parsed = homeSectionsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const sections = parsed.data.map((s) => ({
    type: s.type,
    enabled: s.enabled,
    ...(s.title ? { title: s.title } : {}),
    ...(s.type === "category_products" && s.categoryId ? { categoryId: s.categoryId } : {}),
    ...(s.limit ? { limit: s.limit } : {}),
  }));
  const db = createAdminClient();
  const catIds = [...new Set(sections.flatMap((s) => ("categoryId" in s && s.categoryId ? [s.categoryId] : [])))];
  if (catIds.length) {
    if (!catIds.every((c) => idSchema.safeParse(c).success)) return { error: "Ангилал олдсонгүй" };
    const { data } = await db.from("categories").select("id").in("id", catIds);
    if ((data ?? []).length !== catIds.length) return { error: "Устсан ангиллын хэсэг байна. Тэр хэсгийг хасаад дахин оролдоно уу." };
  }
  const { error } = await db
    .from("settings")
    .upsert({ key: "home_sections", value: sections, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath("/");
  revalidatePath("/admin/home-sections");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Store settings (super_admin only; RLS enforces it as well)           */
/* ------------------------------------------------------------------ */

async function writeSetting(key: string, value: unknown): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("settings").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  // Footer, contact, checkout and the home page all live under the shop layout.
  revalidatePath("/", "layout");
  return { ok: true };
}

async function currentValue(key: string): Promise<Record<string, unknown>> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  const v = data?.value;
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export async function saveStoreSettings(input: unknown): Promise<Result> {
  await requireRole(["super_admin"]);
  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  // Merge so keys added later by other code are kept.
  return writeSetting("store", { ...(await currentValue("store")), ...parsed.data });
}

export async function saveReservationSettings(input: unknown): Promise<Result> {
  await requireRole(["super_admin"]);
  const parsed = reservationSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return writeSetting("reservation", { ...(await currentValue("reservation")), ...parsed.data });
}


// ---------------------------------------------------------------------------
// Delivery zones & blackout days (settings.shipping / settings.deliveryBlackout)
// ---------------------------------------------------------------------------

export async function saveShippingSettings(input: unknown): Promise<Result> {
  await requireRole(["super_admin"]);
  const parsed = shippingSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const codes = parsed.data.zones.map((z) => z.code);
  if (new Set(codes).size !== codes.length) return { error: "Бүсийн код давхцаж байна" };
  if (!parsed.data.zones.some((z) => z.deliverable)) return { error: "Дор хаяж нэг бүс хүргэлттэй байх ёстой" };
  // One area can belong to one zone only.
  const seen = new Map<string, string>();
  for (const z of parsed.data.zones) {
    for (const a of z.areas) {
      if (seen.has(a)) return { error: `${a} нь ${seen.get(a)} болон ${z.code} бүсэд давхар оноогдсон байна` };
      seen.set(a, z.code);
    }
  }
  return writeSetting("shipping", parsed.data);
}

export async function saveDeliveryBlackout(input: unknown): Promise<Result> {
  await requireRole(["super_admin"]);
  const parsed = deliveryBlackoutSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return writeSetting(DELIVERY_BLACKOUT_KEY, { days: [...new Set(parsed.data.days)].sort() });
}
