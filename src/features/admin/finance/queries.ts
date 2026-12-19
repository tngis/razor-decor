import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CncStatus } from "@/types/domain";
import type { DateRange } from "./range";

/**
 * Wrappers around the staff-only report RPCs (migration 20261219000015).
 * Call them with the visitor's session client: the RPCs check is_staff() via auth.uid().
 */

export type FinanceSummary = {
  orderCount: number;
  grossSales: number;
  deliveryFees: number;
  pointsDiscounts: number;
  netSales: number;
  aov: number;
  cncPaidRevenue: number;
  cncPaidCount: number;
  cancelledPaidAmount: number;
  cancelledPaidCount: number;
  cancelledUnpaidCount: number;
  returnedAmount: number;
  returnedCount: number;
  pendingPaymentAmount: number;
  pendingPaymentCount: number;
};

export type DailySales = {
  day: string;
  orderCount: number;
  itemsQty: number;
  grossSales: number;
  deliveryFees: number;
  pointsDiscounts: number;
  netSales: number;
  cncRevenue: number;
};

export type VariantSales = {
  productId: string | null;
  variantId: string | null;
  productName: string;
  variantLabel: string | null;
  sku: string | null;
  qty: number;
  revenue: number;
  orderCount: number;
};

export type CategorySales = { categoryId: string | null; categoryName: string; qty: number; revenue: number; orderCount: number };

export type TopCustomer = { phone: string; customerName: string; userId: string | null; orderCount: number; total: number; lastOrderAt: string };

export type CncFunnelRow = { status: CncStatus; reached: number; current: number; quoteTotal: number };

export type ReportResult<T> = { data: T; error: null } | { data: null; error: string };

const n = (v: unknown) => Number(v ?? 0);

function rangeArgs(range: DateRange) {
  return { p_from: range.start.toISOString(), p_to: range.end.toISOString() };
}

function fail(message: string): { data: null; error: string } {
  console.error("[admin-report]", message);
  return {
    data: null,
    error: /function .* does not exist|Could not find the function/i.test(message)
      ? "Тайлангийн функц олдсонгүй. 20261219000015 migration-г хэрэгжүүлнэ үү."
      : "Тайлан ачаалахад алдаа гарлаа.",
  };
}

type Row = Record<string, unknown>;

export async function getFinanceSummary(db: SupabaseClient, range: DateRange): Promise<ReportResult<FinanceSummary>> {
  const { data, error } = await db.rpc("admin_finance_summary", rangeArgs(range));
  if (error) return fail(error.message);
  const r = (data ?? {}) as Row;
  return {
    error: null,
    data: {
      orderCount: n(r.order_count),
      grossSales: n(r.gross_sales),
      deliveryFees: n(r.delivery_fees),
      pointsDiscounts: n(r.points_discounts),
      netSales: n(r.net_sales),
      aov: n(r.aov),
      cncPaidRevenue: n(r.cnc_paid_revenue),
      cncPaidCount: n(r.cnc_paid_count),
      cancelledPaidAmount: n(r.cancelled_paid_amount),
      cancelledPaidCount: n(r.cancelled_paid_count),
      cancelledUnpaidCount: n(r.cancelled_unpaid_count),
      returnedAmount: n(r.returned_amount),
      returnedCount: n(r.returned_count),
      pendingPaymentAmount: n(r.pending_payment_amount),
      pendingPaymentCount: n(r.pending_payment_count),
    },
  };
}

export async function getSalesByDay(db: SupabaseClient, range: DateRange): Promise<ReportResult<DailySales[]>> {
  const { data, error } = await db.rpc("admin_sales_by_day", rangeArgs(range));
  if (error) return fail(error.message);
  return {
    error: null,
    data: ((data ?? []) as Row[]).map((r) => ({
      day: String(r.day),
      orderCount: n(r.order_count),
      itemsQty: n(r.items_qty),
      grossSales: n(r.gross_sales),
      deliveryFees: n(r.delivery_fees),
      pointsDiscounts: n(r.points_discounts),
      netSales: n(r.net_sales),
      cncRevenue: n(r.cnc_revenue),
    })),
  };
}

export async function getSalesByVariant(db: SupabaseClient, range: DateRange): Promise<ReportResult<VariantSales[]>> {
  const { data, error } = await db.rpc("admin_sales_by_variant", rangeArgs(range)).limit(5000);
  if (error) return fail(error.message);
  return {
    error: null,
    data: ((data ?? []) as Row[]).map((r) => ({
      productId: (r.product_id as string | null) ?? null,
      variantId: (r.variant_id as string | null) ?? null,
      productName: String(r.product_name ?? ""),
      variantLabel: (r.variant_label as string | null) ?? null,
      sku: (r.sku as string | null) ?? null,
      qty: n(r.qty),
      revenue: n(r.revenue),
      orderCount: n(r.order_count),
    })),
  };
}

export async function getSalesByCategory(db: SupabaseClient, range: DateRange): Promise<ReportResult<CategorySales[]>> {
  const { data, error } = await db.rpc("admin_sales_by_category", rangeArgs(range));
  if (error) return fail(error.message);
  return {
    error: null,
    data: ((data ?? []) as Row[]).map((r) => ({
      categoryId: (r.category_id as string | null) ?? null,
      categoryName: String(r.category_name ?? "Ангилалгүй"),
      qty: n(r.qty),
      revenue: n(r.revenue),
      orderCount: n(r.order_count),
    })),
  };
}

export async function getTopCustomers(db: SupabaseClient, range: DateRange, limit = 50): Promise<ReportResult<TopCustomer[]>> {
  const { data, error } = await db.rpc("admin_top_customers", { ...rangeArgs(range), p_limit: limit });
  if (error) return fail(error.message);
  return {
    error: null,
    data: ((data ?? []) as Row[]).map((r) => ({
      phone: String(r.phone ?? ""),
      customerName: String(r.customer_name ?? ""),
      userId: (r.user_id as string | null) ?? null,
      orderCount: n(r.order_count),
      total: n(r.total),
      lastOrderAt: String(r.last_order_at ?? ""),
    })),
  };
}

export async function getCncFunnel(db: SupabaseClient, range: DateRange): Promise<ReportResult<CncFunnelRow[]>> {
  const { data, error } = await db.rpc("admin_cnc_funnel", rangeArgs(range));
  if (error) return fail(error.message);
  return {
    error: null,
    data: ((data ?? []) as Row[]).map((r) => ({
      status: r.status as CncStatus,
      reached: n(r.reached),
      current: n(r.current_count),
      quoteTotal: n(r.quote_total),
    })),
  };
}
