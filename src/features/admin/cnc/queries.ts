import "server-only";
import { likeTerm } from "@/features/admin/like-term";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { createClient } from "@/lib/supabase/server";
import type { CncStatus } from "@/types/domain";

export const PAGE_SIZE = 50;

const SORTS = { number: "number", created: "created_at", needed: "needed_by", name: "customer_name", quote: "quote_amount" } as const;
export type CncSort = keyof typeof SORTS;

export const CNC_INITIAL_SORT = { id: "created", dir: "desc" } as const;

export type CncFilters = { status: CncStatus | ""; q: string; sort: CncSort; dir: "asc" | "desc"; page: number };

export type CncRow = {
  id: string;
  number: string;
  createdAt: string;
  neededBy: string | null;
  customerName: string;
  phone: string;
  guest: boolean;
  material: string;
  quantity: number;
  quoteAmount: number | null;
  status: CncStatus;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseCncFilters(sp: Record<string, string | string[] | undefined>): CncFilters {
  const status = one(sp.status);
  const sort = one(sp.sort);
  const dir = one(sp.dir);
  return {
    status: Object.hasOwn(CNC_STATUS_LABEL, status) ? (status as CncStatus) : "",
    q: one(sp.q).trim().slice(0, 60),
    sort: Object.hasOwn(SORTS, sort) ? (sort as CncSort) : CNC_INITIAL_SORT.id,
    dir: dir === "asc" || dir === "desc" ? dir : CNC_INITIAL_SORT.dir,
    page: Math.max(1, Math.min(1000, Number.parseInt(one(sp.page), 10) || 1)),
  };
}

export async function listCncRequests(f: CncFilters): Promise<{ rows: CncRow[]; total: number; error: { code: string } | null }> {
  const db = await createClient();
  let query = db.from("cnc_requests").select("id, number, created_at, needed_by, customer_name, phone, user_id, material, quantity, quote_amount, status", { count: "exact" });
  if (f.status) query = query.eq("status", f.status);
  const term = likeTerm(f.q);
  if (term) query = query.or(`number.ilike.%${term}%,customer_name.ilike.%${term}%,phone.ilike.%${term}%`);
  const { data, count, error } = await query
    .order(SORTS[f.sort], { ascending: f.dir === "asc", nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);
  if (error) console.error("listCncRequests", error);
  return {
    rows: (data ?? []).map((c) => ({
      id: c.id,
      number: c.number,
      createdAt: c.created_at,
      neededBy: c.needed_by,
      customerName: c.customer_name,
      phone: c.phone,
      guest: !c.user_id,
      material: c.material,
      quantity: c.quantity,
      quoteAmount: c.quote_amount,
      status: c.status as CncStatus,
    })),
    total: count ?? 0,
    error,
  };
}

/** How many wait for the workshop: not looked at yet, and paid but not started. */
export async function cncCounts(): Promise<Partial<Record<CncStatus, number>>> {
  const db = await createClient();
  const head = (status: CncStatus) => db.from("cnc_requests").select("id", { count: "exact", head: true }).eq("status", status);
  const [received, paid] = await Promise.all([head("received"), head("paid")]);
  return { received: received.count ?? 0, paid: paid.count ?? 0 };
}
