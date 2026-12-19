import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime } from "@/lib/format";
import type { CsvCell } from "./csv";
import { getCncFunnel, getSalesByCategory, getSalesByDay, getSalesByVariant, getTopCustomers, type ReportResult } from "./queries";
import type { DateRange } from "./range";

export const REPORT_KEYS = ["variants", "categories", "days", "customers", "cnc"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

type Table = { header: string[]; rows: CsvCell[][] };

function map<T>(r: ReportResult<T[]>, header: string[], row: (x: T) => CsvCell[]): ReportResult<Table> {
  return r.error !== null ? r : { data: { header, rows: r.data.map(row) }, error: null };
}

/** Builds the CSV table for one report. Each table matches the one shown on /admin/reports. */
export async function buildReportTable(db: SupabaseClient, key: ReportKey, range: DateRange): Promise<ReportResult<Table>> {
  switch (key) {
    case "variants":
      return map(await getSalesByVariant(db, range), ["Бараа", "Хувилбар", "SKU", "Тоо ширхэг", "Борлуулалт (₮)", "Захиалгын тоо"], (r) => [
        r.productName, r.variantLabel, r.sku, r.qty, r.revenue, r.orderCount,
      ]);
    case "categories":
      return map(await getSalesByCategory(db, range), ["Ангилал", "Тоо ширхэг", "Борлуулалт (₮)", "Захиалгын тоо"], (r) => [
        r.categoryName, r.qty, r.revenue, r.orderCount,
      ]);
    case "days":
      return map(
        await getSalesByDay(db, range),
        ["Өдөр", "Захиалга", "Ширхэг", "Барааны дүн (₮)", "Хүргэлт (₮)", "Оноо (₮)", "Цэвэр (₮)", "CNC (₮)"],
        (r) => [r.day, r.orderCount, r.itemsQty, r.grossSales, r.deliveryFees, r.pointsDiscounts, r.netSales, r.cncRevenue],
      );
    case "customers":
      return map(await getTopCustomers(db, range, 1000), ["Нэр", "Утас", "Бүртгэлтэй", "Захиалга", "Нийт (₮)", "Сүүлд"], (r) => [
        r.customerName, r.phone, r.userId ? "Тийм" : "Зочин", r.orderCount, r.total, r.lastOrderAt ? formatDateTime(r.lastOrderAt) : "",
      ]);
    case "cnc":
      return map(await getCncFunnel(db, range), ["Төлөв", "Хүрсэн", "Одоо энэ төлөвт", "Саналын дүн (₮)"], (r) => [
        CNC_STATUS_LABEL[r.status] ?? r.status, r.reached, r.current, r.quoteTotal,
      ]);
  }
}
