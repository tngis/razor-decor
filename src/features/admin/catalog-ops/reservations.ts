import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/domain";
import { variantLabel } from "./variant-label";

export const RESERVATION_STATUSES = [
  { key: "active", label: "Идэвхтэй" },
  { key: "committed", label: "Зарагдсан" },
  { key: "released", label: "Суллагдсан" },
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number]["key"];

export type Reservation = {
  id: string;
  quantity: number;
  expiresAt: string;
  createdAt: string;
  order: { id: string; number: string; status: OrderStatus; customer: string; phone: string } | null;
  variantId: string | null;
  sku: string;
  label: string;
  productId: string | null;
  productName: string;
};

export type ReservedProduct = {
  id: string;
  name: string;
  isActive: boolean;
  /** Of the variants on sale: there, and there and not held. */
  stock: number;
  available: number;
  /** Units held by open orders. */
  held: number;
  /** Variants whose own counter is not what the open orders add up to. They must agree. */
  mismatched: { sku: string; counter: number; held: number }[];
  rows: Reservation[];
};

const SELECT =
  "id, quantity, expires_at, created_at, order:orders(id, number, status, customer_name, phone), variant:product_variants(id, sku, options, product:products(id, name))";

type Row = {
  id: string;
  quantity: number;
  expires_at: string;
  created_at: string;
  order: { id: string; number: string; status: OrderStatus; customer_name: string; phone: string } | null;
  variant: { id: string; sku: string; options: Record<string, string> | null; product: { id: string; name: string } | null } | null;
};

const toReservation = (r: Row): Reservation => ({
  id: r.id,
  quantity: r.quantity,
  expiresAt: r.expires_at,
  createdAt: r.created_at,
  order: r.order && { id: r.order.id, number: r.order.number, status: r.order.status, customer: r.order.customer_name, phone: r.order.phone },
  variantId: r.variant?.id ?? null,
  sku: r.variant?.sku ?? "",
  label: variantLabel(r.variant?.options ?? null),
  productId: r.variant?.product?.id ?? null,
  productName: r.variant?.product?.name ?? "Устгасан бараа",
});

const sum = <T>(list: T[], of: (x: T) => number) => list.reduce((total, x) => total + of(x), 0);

/** Everything held for unpaid orders right now, by product, next to the counters it has to match. */
export async function getActiveReservations(productId?: string) {
  const db = await createClient();
  const [open, counted] = await Promise.all([
    db.from("inventory_reservations").select(SELECT).eq("status", "active").order("expires_at").limit(2000),
    db.from("product_variants").select("product_id").gt("reserved", 0).limit(2000),
  ]);
  if (open.error) throw new Error(`reservations: ${open.error.message}`);
  if (counted.error) throw new Error(`reserved counters: ${counted.error.message}`);

  const all = (open.data as unknown as Row[]).map(toReservation);
  const ids = [...new Set([...all.map((r) => r.productId), ...counted.data.map((v) => v.product_id as string)])].filter((id) => id && (!productId || id === productId));
  // All the variants of each, not only the held ones: the product's stock is theirs together.
  const products = ids.length ? await db.from("products").select("id, name, is_active, variants:product_variants(id, sku, stock, reserved, is_active)").in("id", ids) : { data: [], error: null };
  if (products.error) throw new Error(`reserved products: ${products.error.message}`);

  const list = products.data
    .map((p): ReservedProduct => {
      const rows = all.filter((r) => r.productId === p.id);
      const onSale = p.variants.filter((v) => v.is_active);
      return {
        id: p.id,
        name: p.name,
        isActive: p.is_active,
        stock: sum(onSale, (v) => v.stock),
        available: sum(onSale, (v) => v.stock - v.reserved),
        held: sum(rows, (r) => r.quantity),
        mismatched: p.variants
          .map((v) => ({ sku: v.sku, counter: v.reserved, held: sum(rows.filter((r) => r.variantId === v.id), (r) => r.quantity) }))
          .filter((v) => v.counter !== v.held),
        rows,
      };
    })
    .sort((a, b) => b.held - a.held || a.name.localeCompare(b.name, "mn"));
  const rows = list.flatMap((p) => p.rows);
  // Taken together with the rows, so that "expired" fits what is shown.
  const now = Date.now();
  const orders = (match: (r: Reservation) => boolean) => new Set(rows.filter(match).map((r) => r.order?.id)).size;
  return {
    products: list,
    now,
    units: sum(rows, (r) => r.quantity),
    orders: orders(() => true),
    expired: orders((r) => new Date(r.expiresAt).getTime() < now),
    mismatched: list.filter((p) => p.mismatched.length).length,
    // Held for an order that is no longer waiting for payment: must never happen.
    orphaned: [...new Set(rows.filter((r) => r.order?.status !== "pending_payment").map((r) => r.order?.number ?? "—"))],
  };
}

/** The newest 300 that ended one way or the other. */
export async function getPastReservations(status: Exclude<ReservationStatus, "active">) {
  const db = await createClient();
  const { data, error } = await db.from("inventory_reservations").select(SELECT).eq("status", status).order("created_at", { ascending: false }).limit(300);
  if (error) throw new Error(`reservations: ${error.message}`);
  return (data as unknown as Row[]).map(toReservation);
}
