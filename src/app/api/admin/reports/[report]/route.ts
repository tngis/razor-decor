import type { NextRequest } from "next/server";
import { z } from "zod";
import { toCsv } from "@/features/admin/finance/csv";
import { buildReportTable, REPORT_KEYS } from "@/features/admin/finance/report-csv";
import { resolveRange } from "@/features/admin/finance/range";
import { jsonError } from "@/lib/api";
import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const querySchema = z.object({
  report: z.enum(REPORT_KEYS),
  from: day,
  to: day,
});

/** GET /api/admin/reports/{variants|categories|days|customers|cnc}?from=yyyy-MM-dd&to=yyyy-MM-dd → CSV */
export async function GET(req: NextRequest, ctx: { params: Promise<{ report: string }> }) {
  const profile = await getProfile();
  if (!profile || !isStaff(profile.role)) return jsonError("Эрх хүрэхгүй", 403);

  const { report } = await ctx.params;
  const parsed = querySchema.safeParse({
    report,
    from: req.nextUrl.searchParams.get("from"),
    to: req.nextUrl.searchParams.get("to"),
  });
  if (!parsed.success) return jsonError("Буруу хүсэлт", 422);

  const range = resolveRange({ preset: "custom", from: parsed.data.from, to: parsed.data.to });
  const supabase = await createClient();
  const table = await buildReportTable(supabase, parsed.data.report, range);
  if (table.error !== null) return jsonError(table.error, 500);

  const filename = `razor-${parsed.data.report}-${range.from}_${range.to}.csv`;
  return new Response(toCsv(table.data.header, table.data.rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
