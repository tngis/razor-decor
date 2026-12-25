import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { StoredShipping } from "@/features/checkout/address";
import type { CncStatus, OrderStatus, PlateCustomization } from "@/types/domain";

export type OrderView = {
  id: string;
  number: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  shippingAddress: StoredShipping;
  deliveryMethod: string;
  deliverOn: string | null;
  shipZone: string | null;
  note: string | null;
  email: string | null;
  preparedAt: string | null;
  cancelledAt: string | null;
  deliveryFee: number;
  subtotal: number;
  pointsUsed: number;
  pointsEarned: number;
  total: number;
  createdAt: string;
  paidAt: string | null;
  userId: string | null;
  items: {
    id: string;
    productName: string;
    variantLabel: string | null;
    imageUrl: string | null;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    customization: PlateCustomization | null;
    productId: string | null;
  }[];
  events: { status: OrderStatus; note: string | null; createdAt: string }[];
};

/** Loads an order with the service role. Callers must check access first (features/orders/access). */
export async function getOrderView(id: string): Promise<OrderView | null> {
  const { data: o } = await createAdminClient()
    .from("orders")
    .select(
      `id, number, status, customer_name, phone, email, shipping_address, delivery_method, delivery_fee, subtotal,
       points_used, points_earned, total, created_at, paid_at, user_id, deliver_on, ship_zone, note, prepared_at, cancelled_at,
       items:order_items(id, product_id, product_name, variant_label, image_url, unit_price, quantity, line_total, customization),
       events:order_events(status, note, created_at)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!o) return null;
  type Item = { id: string; product_id: string | null; product_name: string; variant_label: string | null; image_url: string | null; unit_price: number; quantity: number; line_total: number; customization: PlateCustomization | null };
  type Ev = { status: OrderStatus; note: string | null; created_at: string };
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    customerName: o.customer_name,
    phone: o.phone,
    shippingAddress: o.shipping_address ?? {},
    deliveryMethod: o.delivery_method,
    deliverOn: o.deliver_on,
    shipZone: o.ship_zone,
    note: o.note,
    email: o.email,
    preparedAt: o.prepared_at,
    cancelledAt: o.cancelled_at,
    deliveryFee: o.delivery_fee,
    subtotal: o.subtotal,
    pointsUsed: o.points_used,
    pointsEarned: o.points_earned,
    total: o.total,
    createdAt: o.created_at,
    paidAt: o.paid_at,
    userId: o.user_id,
    items: (o.items as Item[]).map((i) => ({
      id: i.id,
      productId: i.product_id,
      productName: i.product_name,
      variantLabel: i.variant_label,
      imageUrl: i.image_url,
      unitPrice: i.unit_price,
      quantity: i.quantity,
      lineTotal: i.line_total,
      customization: i.customization,
    })),
    events: (o.events as Ev[])
      .map((e) => ({ status: e.status, note: e.note, createdAt: e.created_at }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export type OrderSummary = {
  id: string;
  number: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  deliverOn: string | null;
  deliveryMethod: string;
  thumbs: (string | null)[];
  itemCount: number;
  lineCount: number;
};

export type MyOrdersTab = "all" | "active" | "delivered" | "cancelled";
const TAB_STATUSES: Record<Exclude<MyOrdersTab, "all">, OrderStatus[]> = {
  active: ["pending_payment", "paid", "processing", "shipped"],
  delivered: ["delivered", "returned"],
  cancelled: ["cancelled"],
};

/** The signed-in customer's orders. Unpaid orders that expired (cancelled, never paid) are hidden, as in Vonscent. */
export async function getMyOrders(tab: MyOrdersTab = "all", limit = 50): Promise<OrderSummary[]> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  // Filter explicitly: staff RLS can read every order, but "my orders" must stay mine.
  let q = supabase
    .from("orders")
    .select("id, number, status, total, created_at, deliver_on, delivery_method, items:order_items(image_url, quantity)")
    .eq("user_id", auth.user.id)
    .or("status.neq.cancelled,paid_at.not.is.null")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (tab !== "all") q = q.in("status", TAB_STATUSES[tab]);
  const { data } = await q;
  return (data ?? []).map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    total: o.total,
    createdAt: o.created_at,
    deliverOn: o.deliver_on,
    deliveryMethod: o.delivery_method,
    thumbs: (o.items as { image_url: string | null }[]).slice(0, 4).map((i) => i.image_url),
    itemCount: (o.items as { quantity: number }[]).reduce((s, i) => s + i.quantity, 0),
    lineCount: (o.items as unknown[]).length,
  }));
}

export type CncView = {
  id: string;
  number: string;
  /** Null for a guest. */
  userId: string | null;
  status: CncStatus;
  customerName: string;
  phone: string;
  material: string;
  thicknessMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
  quantity: number;
  neededBy: string | null;
  description: string | null;
  files: { path: string; name: string; size: number; type: string }[];
  quoteAmount: number | null;
  quoteLeadDays: number | null;
  quoteValidUntil: string | null;
  quoteNote: string | null;
  createdAt: string;
  events: { status: CncStatus; note: string | null; createdAt: string }[];
};

export async function getCncView(id: string): Promise<CncView | null> {
  const { data: c } = await createAdminClient()
    .from("cnc_requests")
    .select("*, events:cnc_events(status, note, created_at)")
    .eq("id", id)
    .maybeSingle();
  if (!c) return null;
  return {
    id: c.id,
    number: c.number,
    userId: c.user_id,
    status: c.status,
    customerName: c.customer_name,
    phone: c.phone,
    material: c.material,
    thicknessMm: c.thickness_mm === null ? null : Number(c.thickness_mm),
    widthMm: c.width_mm,
    heightMm: c.height_mm,
    quantity: c.quantity,
    neededBy: c.needed_by,
    description: c.description,
    files: c.files ?? [],
    quoteAmount: c.quote_amount,
    quoteLeadDays: c.quote_lead_days,
    quoteValidUntil: c.quote_valid_until,
    quoteNote: c.quote_note,
    createdAt: c.created_at,
    events: (c.events as { status: CncStatus; note: string | null; created_at: string }[])
      .map((e) => ({ status: e.status, note: e.note, createdAt: e.created_at }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}
