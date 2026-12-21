import type { NextRequest } from "next/server";
import { z } from "zod";
import { COSTS_LIMIT, listCosts } from "@/features/admin/finance/costs/queries";
import { PAYMENT_METHOD_LABEL } from "@/features/admin/finance/costs/schemas";
import { toCsv } from "@/features/admin/finance/csv";
import { resolveRange } from "@/features/admin/finance/range";
import { jsonError } from "@/lib/api";
import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const querySchema = z.object({ from: day, to: day, cat: z.guid().optional() });

/** GET /api/admin/costs?from=yyyy-MM-dd&to=yyyy-MM-dd[&cat=uuid] → CSV of cost entries */
export async function GET(req: NextRequest) {
  const profile = await getProfile();
  if (!profile || !isStaff(profile.role)) return jsonError("Эрх хүрэхгүй", 403);

  const sp = req.nextUrl.searchParams;
  const parsed = querySchema.safeParse({ from: sp.get("from"), to: sp.get("to"), cat: sp.get("cat") ?? undefined });
  if (!parsed.success) return jsonError("Буруу хүсэлт", 422);

  const range = resolveRange({ preset: "custom", from: parsed.data.from, to: parsed.data.to });
  const supabase = await createClient();
  const costs = await listCosts(supabase, range, { categoryId: parsed.data.cat, limit: COSTS_LIMIT * 10 });
  if (costs.error) return jsonError(costs.error, 500);

  const header = ["Огноо", "Ангилал", "Дүн", "Тайлбар", "Нийлүүлэгч", "Төлбөрийн хэлбэр", "Давтагддаг", "Баримт", "Бүртгэсэн", "Бүртгэсэн огноо"];
  const rows = costs.data.map((c) => [
    c.date,
    c.categoryName,
    c.amount,
    c.description,
    c.vendor,
    PAYMENT_METHOD_LABEL[c.paymentMethod] ?? c.paymentMethod,
    c.isRecurring ? "Тийм" : "Үгүй",
    c.receiptPath ? "Тийм" : "Үгүй",
    c.createdByName,
    c.createdAt,
  ]);
  rows.push(["Нийт", "", costs.data.reduce((s, c) => s + c.amount, 0), "", "", "", "", "", "", ""]);

  const filename = `razor-costs-${range.from}_${range.to}.csv`;
  return new Response(toCsv(header, rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
