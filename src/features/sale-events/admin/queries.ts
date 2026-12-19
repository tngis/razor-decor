import "server-only";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { createClient } from "@/lib/supabase/server";
import { toUbInput, type OtherEvent, type PickerProduct, type SaleEventInput } from "./schema";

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

export async function listSaleEvents() {
  const supabase = await createClient();
  const [{ data: events, error }, { data: items }, { data: used }] = await Promise.all([
    supabase.from("sale_events").select("*").order("starts_at", { ascending: false }),
    supabase.from("sale_event_items").select("event_id, product_id, variant_id"),
    supabase.from("order_items").select("sale_event_id").not("sale_event_id", "is", null),
  ]);
  if (error) return { events: [] as (SaleEventRow & { itemCount: number; orderLines: number })[], error: error.message };
  const count = new Map<string, number>();
  for (const i of items ?? []) count.set(i.event_id, (count.get(i.event_id) ?? 0) + 1);
  const orders = new Map<string, number>();
  for (const o of (used ?? []) as { sale_event_id: string }[]) orders.set(o.sale_event_id, (orders.get(o.sale_event_id) ?? 0) + 1);
  return {
    events: (events as SaleEventRow[]).map((e) => ({ ...e, itemCount: count.get(e.id) ?? 0, orderLines: orders.get(e.id) ?? 0 })),
    error: null,
  };
}

/** Event as form input (items grouped per product), or null. */
export async function getSaleEventInput(id: string): Promise<{ input: SaleEventInput; row: SaleEventRow } | null> {
  const supabase = await createClient();
  const [{ data: e }, { data: items }] = await Promise.all([
    supabase.from("sale_events").select("*").eq("id", id).maybeSingle(),
    supabase.from("sale_event_items").select(ITEM_SELECT).eq("event_id", id).order("created_at"),
  ]);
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
  const { data } = await supabase
    .from("products")
    .select(
      "id, name, kind, is_active, options:product_options(name, position), images:product_images(url, position), variants:product_variants(id, sku, options, price, is_active)",
    )
    .order("name");
  type Row = {
    id: string;
    name: string;
    kind: "standard" | "plate";
    is_active: boolean;
    options: { name: string; position: number }[];
    images: { url: string; position: number }[];
    variants: { id: string; sku: string; options: Record<string, string>; price: number; is_active: boolean }[];
  };
  return ((data ?? []) as Row[]).map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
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
