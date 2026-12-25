import "server-only";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { createClient } from "@/lib/supabase/server";
import { discountRange, toUbInput, type OtherEvent, type PickerProduct, type SaleEventInput } from "./schema";

// All reads here run with the staff session (RLS: staff read everything).

export type SaleEventRow = {
  id: string;
  name: string;
  description: string | null;
  banner_url: string | null;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  priority: number;
  created_at: string;
};

type ItemRow = {
  event_id: string;
  product_id: string | null;
  variant_id: string | null;
  discount_type: "percent" | "fixed";
  value: number;
  variant: { product_id: string } | null;
};

const ITEM_SELECT = "event_id, product_id, variant_id, discount_type, value, variant:product_variants(product_id)";

/** An event with how many products are in it, by how much («10–20%»), and how many order lines were sold at its prices. */
export type SaleEventListRow = SaleEventRow & { products: number; discount: string | null; orderLines: number };

export async function listSaleEvents(): Promise<{ events: SaleEventListRow[]; error: string | null }> {
  const supabase = await createClient();
  const [{ data: events, error }, { data: items }, { data: used }] = await Promise.all([
    supabase.from("sale_events").select("*").order("starts_at", { ascending: false }),
    supabase.from("sale_event_items").select(ITEM_SELECT),
    supabase.from("order_items").select("sale_event_id").not("sale_event_id", "is", null),
  ]);
  if (error) return { events: [], error: error.message };
  const byEvent = new Map<string, ItemRow[]>();
  for (const i of (items ?? []) as unknown as ItemRow[]) byEvent.set(i.event_id, [...(byEvent.get(i.event_id) ?? []), i]);
  const orders = new Map<string, number>();
  for (const o of (used ?? []) as { sale_event_id: string }[]) orders.set(o.sale_event_id, (orders.get(o.sale_event_id) ?? 0) + 1);
  return {
    events: (events as SaleEventRow[]).map((e) => {
      const mine = byEvent.get(e.id) ?? [];
      return {
        ...e,
        products: new Set(mine.map((i) => i.product_id ?? i.variant?.product_id)).size,
        discount: discountRange(mine),
        orderLines: orders.get(e.id) ?? 0,
      };
    }),
    error: null,
  };
}

/** Event as form input (items grouped per product), or null. */
export async function getSaleEventInput(id: string): Promise<{ input: SaleEventInput; row: SaleEventRow } | null> {
  const supabase = await createClient();
  const [{ data: e, error }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from("sale_events").select("*").eq("id", id).maybeSingle(),
    supabase.from("sale_event_items").select(ITEM_SELECT).eq("event_id", id).order("created_at"),
  ]);
  // Without its products the event would be saved as having none.
  if (error ?? itemsError) throw error ?? itemsError;
  if (!e) return null;
  const row = e as SaleEventRow;
  const groups = new Map<string, SaleEventInput["items"][number]>();
  for (const i of (items ?? []) as unknown as ItemRow[]) {
    const productId = i.product_id ?? i.variant?.product_id;
    if (!productId) continue;
    if (i.product_id) {
      groups.set(productId, { productId, scope: "all", variantIds: [], discountType: i.discount_type, value: i.value });
      continue;
    }
    const g = groups.get(productId);
    if (g && g.scope === "all") continue;
    if (g) g.variantIds.push(i.variant_id!);
    else groups.set(productId, { productId, scope: "variants", variantIds: [i.variant_id!], discountType: i.discount_type, value: i.value });
  }
  return {
    row,
    input: {
      id: row.id,
      name: row.name,
      description: row.description ?? "",
      bannerUrl: row.banner_url ?? "",
      startsAt: toUbInput(row.starts_at),
      endsAt: toUbInput(row.ends_at),
      isActive: row.is_active,
      priority: row.priority,
      items: [...groups.values()],
    },
  };
}

export async function getPickerProducts(): Promise<PickerProduct[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, is_active, category:categories(name), options:product_options(name, position), images:product_images(url, position), variants:product_variants(id, sku, options, price, is_active)",
    )
    .order("name");
  if (error) throw error;
  type Row = {
    id: string;
    name: string;
    is_active: boolean;
    category: { name: string } | null;
    options: { name: string; position: number }[];
    images: { url: string; position: number }[];
    variants: { id: string; sku: string; options: Record<string, string>; price: number; is_active: boolean }[];
  };
  return ((data ?? []) as unknown as Row[]).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category?.name ?? null,
    isActive: p.is_active,
    imageUrl: [...p.images].sort((a, b) => a.position - b.position)[0]?.url ?? null,
    variants: [...p.variants]
      .sort((a, b) => a.sku.localeCompare(b.sku))
      .map((v) => ({ id: v.id, sku: v.sku, label: variantLabel(v.options, p.options), price: v.price, isActive: v.is_active })),
  }));
}

/** Active events that have not ended (excluding `exceptId`), for overlap warnings. */
export async function getOtherOpenEvents(exceptId?: string): Promise<OtherEvent[]> {
  const supabase = await createClient();
  let q = supabase.from("sale_events").select("id, name, starts_at, ends_at").eq("is_active", true).gt("ends_at", new Date().toISOString());
  if (exceptId) q = q.neq("id", exceptId);
  const { data: events } = await q;
  if (!events?.length) return [];
  const { data: items } = await supabase
    .from("sale_event_items")
    .select("event_id, product_id, variant_id")
    .in(
      "event_id",
      events.map((e) => e.id),
    );
  return events.map((e) => {
    const mine = (items ?? []).filter((i) => i.event_id === e.id);
    return {
      id: e.id,
      name: e.name,
      startsAt: e.starts_at,
      endsAt: e.ends_at,
      productIds: mine.flatMap((i) => (i.product_id ? [i.product_id as string] : [])),
      variantIds: mine.flatMap((i) => (i.variant_id ? [i.variant_id as string] : [])),
    };
  });
}
