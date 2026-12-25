import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { CncStatus, OrderStatus, Role } from "@/types/domain";
import type { CustomerSort, PointsReason } from "./labels";

export const CUSTOMERS_PER_PAGE = 50;

export type CustomerListRow = {
  id: string;
  phone: string | null;
  fullName: string | null;
  email: string | null;
  role: Role;
  pointsBalance: number;
  createdAt: string;
  orderCount: number;
  paidOrderCount: number;
  paidTotal: number;
  lastOrderAt: string | null;
};

type CustomerRpcRow = {
  id: string;
  phone: string | null;
  full_name: string | null;
  email: string | null;
  role: Role;
  points_balance: number;
  created_at: string;
  order_count: number;
  paid_order_count: number;
  paid_total: number;
  last_order_at: string | null;
  total_count: number;
};

/** One page of customers with order aggregates (admin_customers RPC, staff-only). */
export async function getCustomers(opts: { q?: string; role?: Role; sort: CustomerSort; page: number }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_customers", {
    p_search: opts.q || null,
    p_role: opts.role ?? null,
    p_sort: opts.sort,
    p_limit: CUSTOMERS_PER_PAGE,
    p_offset: opts.page * CUSTOMERS_PER_PAGE,
  });
  if (error) return { rows: [] as CustomerListRow[], total: 0, error: error.message };
  const raw = (data ?? []) as CustomerRpcRow[];
  const rows: CustomerListRow[] = raw.map((r) => ({
    id: r.id,
    phone: r.phone,
    fullName: r.full_name,
    email: r.email,
    role: r.role,
    pointsBalance: r.points_balance,
    createdAt: r.created_at,
    orderCount: Number(r.order_count),
    paidOrderCount: Number(r.paid_order_count),
    paidTotal: Number(r.paid_total),
    lastOrderAt: r.last_order_at,
  }));
  return { rows, total: raw.length ? Number(raw[0].total_count) : 0, error: null };
}

export type LedgerEntry = {
  id: number;
  userId: string;
  delta: number;
  reason: PointsReason;
  orderId: string | null;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
};

type LedgerRow = {
  id: number;
  user_id: string;
  delta: number;
  reason: PointsReason;
  order_id: string | null;
  note: string | null;
  created_at: string;
  created_by: string | null;
};

function mapLedger(l: LedgerRow): LedgerEntry {
  return {
    id: l.id,
    userId: l.user_id,
    delta: l.delta,
    reason: l.reason,
    orderId: l.order_id,
    note: l.note,
    createdAt: l.created_at,
    createdBy: l.created_by,
  };
}

const LEDGER_COLUMNS = "id, user_id, delta, reason, order_id, note, created_at, created_by";

export type ProfileName = { id: string; fullName: string | null; phone: string | null };

/** What to call someone in a list: the name, or the phone of those who gave none. */
export const profileName = (p: ProfileName | undefined) => p?.fullName || p?.phone || null;

/** Names for a set of profile ids (ledger customers / adjusting staff). */
export async function getProfileNames(ids: string[]): Promise<Map<string, ProfileName>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, full_name, phone").in("id", unique);
  return new Map(((data ?? []) as { id: string; full_name: string | null; phone: string | null }[]).map((p) => [p.id, { id: p.id, fullName: p.full_name, phone: p.phone }]));
}

export async function getCustomerDetail(id: string) {
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("profiles")
    .select("id, phone, full_name, email, role, points_balance, created_at, updated_at, marketing_opt_out, birthday, gender, car_make, car_model, car_plate, deletion_requested_at")
    .eq("id", id)
    .maybeSingle();
  if (!p) return null;

  // Addresses have no staff RLS policy: read them with the service role (caller is already authorized).
  const db = createAdminClient();
  const [addresses, orders, cnc, ledger, reviews] = await Promise.all([
    db
      .from("addresses")
      .select("id, label, recipient_name, phone, province, district, detail, note, is_default, created_at")
      .eq("user_id", id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("orders")
      .select("id, number, total, status, points_used, points_earned, created_at, paid_at, items:order_items(product_name, quantity)")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("cnc_requests")
      .select("id, number, material, quantity, status, quote_amount, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("loyalty_ledger").select(LEDGER_COLUMNS).eq("user_id", id).order("created_at", { ascending: false }).limit(200),
    supabase
      .from("reviews")
      .select("id, rating, body, status, created_at, products(name, slug, is_active)")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const ledgerRows = ((ledger.data ?? []) as LedgerRow[]).map(mapLedger);
  const staffNames = await getProfileNames(ledgerRows.flatMap((l) => (l.createdBy ? [l.createdBy] : [])));

  type ReviewedProduct = { name: string; slug: string; is_active: boolean };
  type ReviewRow = {
    id: string;
    rating: number;
    body: string | null;
    status: "published" | "hidden";
    created_at: string;
    products: ReviewedProduct | ReviewedProduct[] | null;
  };

  return {
    profile: {
      id: p.id as string,
      phone: p.phone as string | null,
      fullName: p.full_name as string | null,
      email: p.email as string | null,
      role: p.role as Role,
      pointsBalance: p.points_balance as number,
      createdAt: p.created_at as string,
      marketingOptOut: Boolean(p.marketing_opt_out),
      birthday: (p.birthday as string | null) ?? null,
      car: [p.car_make, p.car_model, p.car_plate].filter(Boolean).join(" · ") || null,
      deletionRequestedAt: (p.deletion_requested_at as string | null) ?? null,
    },
    addresses: (addresses.data ?? []) as {
      id: string;
      label: string | null;
      recipient_name: string;
      phone: string;
      province: string;
      district: string;
      detail: string;
      note: string | null;
      is_default: boolean;
    }[],
    orders: (orders.data ?? []) as {
      id: string;
      number: string;
      total: number;
      status: OrderStatus;
      points_used: number;
      points_earned: number;
      created_at: string;
      paid_at: string | null;
      items: { product_name: string; quantity: number }[];
    }[],
    cnc: (cnc.data ?? []) as {
      id: string;
      number: string;
      material: string;
      quantity: number;
      status: CncStatus;
      quote_amount: number | null;
      created_at: string;
    }[],
    ledger: ledgerRows,
    ledgerError: ledger.error?.message ?? null,
    staffNames,
    reviews: ((reviews.data ?? []) as ReviewRow[]).map((r) => ({
      id: r.id,
      rating: r.rating,
      body: r.body,
      status: r.status,
      createdAt: r.created_at,
      product: Array.isArray(r.products) ? (r.products[0] ?? null) : r.products,
    })),
  };
}

export type CustomerDetail = NonNullable<Awaited<ReturnType<typeof getCustomerDetail>>>;

export type LoyaltyStats = {
  issued: number;
  redeemed: number;
  issued_recent: number;
  redeemed_recent: number;
  outstanding: number;
  holders: number;
  by_reason: { reason: PointsReason; count: number; total: number; count_recent: number; total_recent: number }[];
};

export type LoyaltySettings = { earn_rate: number; point_value: number };

export async function getLoyaltyOverview() {
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [settings, stats, recent, top] = await Promise.all([
    supabase.from("settings").select("value, updated_at").eq("key", "loyalty").maybeSingle(),
    supabase.rpc("admin_loyalty_stats", { p_since: since }),
    supabase.from("loyalty_ledger").select(LEDGER_COLUMNS).order("created_at", { ascending: false }).limit(50),
    supabase
      .from("profiles")
      .select("id, full_name, phone, points_balance")
      .gt("points_balance", 0)
      .order("points_balance", { ascending: false })
      .limit(10),
  ]);
  // The defaults in place of what was not read would be saved over it.
  if (settings.error) throw settings.error;
  const value = (settings.data?.value ?? {}) as Partial<LoyaltySettings>;
  const recentRows = ((recent.data ?? []) as LedgerRow[]).map(mapLedger);
  const names = await getProfileNames(recentRows.flatMap((l) => (l.createdBy ? [l.userId, l.createdBy] : [l.userId])));
  return {
    settings: {
      earn_rate: typeof value.earn_rate === "number" ? value.earn_rate : 0.01,
      point_value: typeof value.point_value === "number" ? value.point_value : 1,
    } satisfies LoyaltySettings,
    settingsUpdatedAt: (settings.data?.updated_at as string | undefined) ?? null,
    stats: (stats.data ?? null) as LoyaltyStats | null,
    statsError: stats.error?.message ?? null,
    recent: recentRows,
    recentError: recent.error?.message ?? null,
    names,
    top: ((top.data ?? []) as { id: string; full_name: string | null; phone: string | null; points_balance: number }[]).map((t) => ({
      id: t.id,
      fullName: t.full_name,
      phone: t.phone,
      pointsBalance: t.points_balance,
    })),
  };
}
