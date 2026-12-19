import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DateRange } from "../range";
import type { PaymentMethod } from "./schemas";

/* Reads for the costs pages. Call with the visitor's session client (RLS: staff read). */

export type CostCategory = { id: string; code: string; name: string; sort: number; isActive: boolean };

export type CostRow = {
  id: string;
  date: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  description: string | null;
  vendor: string | null;
  paymentMethod: PaymentMethod;
  receiptPath: string | null;
  isRecurring: boolean;
  createdAt: string;
  createdByName: string | null;
};

type Row = Record<string, unknown>;

function missingTable(message: string) {
  return /relation .* does not exist|Could not find the table|schema cache/i.test(message);
}

export function costsErrorMessage(message: string) {
  console.error("[admin-costs]", message);
  return missingTable(message) ? "Зардлын хүснэгт олдсонгүй. 20261219000018 migration-г хэрэгжүүлнэ үү." : "Зардал ачаалахад алдаа гарлаа.";
}

export async function getCostCategories(db: SupabaseClient): Promise<{ data: CostCategory[]; error: string | null }> {
  const { data, error } = await db.from("cost_categories").select("id, code, name, sort, is_active").order("sort").order("name");
  if (error) return { data: [], error: costsErrorMessage(error.message) };
  return {
    error: null,
    data: ((data ?? []) as Row[]).map((r) => ({
      id: String(r.id),
      code: String(r.code),
      name: String(r.name),
      sort: Number(r.sort ?? 0),
      isActive: Boolean(r.is_active),
    })),
  };
}

export const COSTS_LIMIT = 1000;

/** Costs dated within the range (Ulaanbaatar calendar days), newest first. */
export async function listCosts(
  db: SupabaseClient,
  range: DateRange,
  opts: { categoryId?: string; limit?: number } = {},
): Promise<{ data: CostRow[]; count: number; error: string | null }> {
  let q = db
    .from("costs")
    .select("id, date, category_id, amount, description, vendor, payment_method, receipt_path, is_recurring, created_at, created_by, cost_categories(name)", {
      count: "exact",
    })
    .gte("date", range.from)
    .lte("date", range.to)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? COSTS_LIMIT);
  if (opts.categoryId) q = q.eq("category_id", opts.categoryId);
  const { data, count, error } = await q;
  if (error) return { data: [], count: 0, error: costsErrorMessage(error.message) };
  const rows = (data ?? []) as unknown as Row[];
  const ids = [...new Set(rows.map((r) => r.created_by).filter((v): v is string => typeof v === "string"))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await db.from("profiles").select("id, full_name, phone").in("id", ids);
    for (const p of (ps ?? []) as Row[]) names.set(String(p.id), String(p.full_name || p.phone || ""));
  }
  return {
    data: rows.map((r) => ({ ...toCostRow(r), createdByName: typeof r.created_by === "string" ? names.get(r.created_by) || null : null })),
    count: count ?? 0,
    error: null,
  };
}

function toCostRow(r: Row): CostRow {
  const cat = r.cost_categories as { name?: string } | null;
  return {
    id: String(r.id),
    date: String(r.date),
    categoryId: String(r.category_id),
    categoryName: cat?.name ?? "—",
    amount: Number(r.amount ?? 0),
    description: (r.description as string | null) ?? null,
    vendor: (r.vendor as string | null) ?? null,
    paymentMethod: r.payment_method as PaymentMethod,
    receiptPath: (r.receipt_path as string | null) ?? null,
    isRecurring: Boolean(r.is_recurring),
    createdAt: String(r.created_at),
    createdByName: null,
  };
}

/* ------------------------------------------------------------------ */
/* Unit costs (Өртөг)                                                   */
/* ------------------------------------------------------------------ */

export type UnitCostRow = {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  label: string;
  price: number;
  isActive: boolean;
  costPrice: number | null;
};

export const UNIT_COSTS_PER_PAGE = 50;

/** Strip characters that would break a PostgREST `or=` filter. */
function searchTerm(q: string | undefined) {
  return (q ?? "").replace(/[%,()*\\:"']/g, " ").trim().slice(0, 60);
}

export async function listUnitCosts(
  db: SupabaseClient,
  opts: { q?: string; missing?: boolean; page: number },
): Promise<{ data: UnitCostRow[]; total: number; costed: number; variants: number; error: string | null }> {
  const empty = { data: [], total: 0, costed: 0, variants: 0 };
  const [{ data: costRows, error: costErr }, { count: variantCount }] = await Promise.all([
    db.from("product_variant_costs").select("variant_id, cost_price"),
    db.from("product_variants").select("id", { count: "exact", head: true }),
  ]);
  if (costErr) return { ...empty, error: costsErrorMessage(costErr.message) };
  const costs = new Map(((costRows ?? []) as Row[]).map((r) => [String(r.variant_id), Number(r.cost_price)]));

  let q = db
    .from("product_variants")
    .select("id, product_id, sku, options, price, is_active, products(name)", { count: "exact" })
    .order("product_id")
    .order("price")
    .range(opts.page * UNIT_COSTS_PER_PAGE, (opts.page + 1) * UNIT_COSTS_PER_PAGE - 1);

  const term = searchTerm(opts.q);
  if (term) {
    const { data: ps } = await db.from("products").select("id").ilike("name", `%${term}%`).limit(200);
    const ids = ((ps ?? []) as Row[]).map((p) => String(p.id));
    q = q.or(ids.length ? `sku.ilike.%${term}%,product_id.in.(${ids.join(",")})` : `sku.ilike.%${term}%`);
  }
  if (opts.missing && costs.size) q = q.not("id", "in", `(${[...costs.keys()].join(",")})`);

  const { data, count, error } = await q;
  if (error) return { ...empty, error: costsErrorMessage(error.message) };
  return {
    error: null,
    total: count ?? 0,
    costed: costs.size,
    variants: variantCount ?? 0,
    data: ((data ?? []) as unknown as Row[]).map((r) => {
      const options = (r.options ?? {}) as Record<string, unknown>;
      return {
        variantId: String(r.id),
        productId: String(r.product_id),
        productName: (r.products as { name?: string } | null)?.name ?? "—",
        sku: String(r.sku ?? ""),
        label: Object.values(options).map(String).join(" / "),
        price: Number(r.price ?? 0),
        isActive: Boolean(r.is_active),
        costPrice: costs.get(String(r.id)) ?? null,
      };
    }),
  };
}
