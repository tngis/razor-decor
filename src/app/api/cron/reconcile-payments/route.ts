import { NextResponse, type NextRequest } from "next/server";
import { confirmPayment } from "@/features/payment/service";
import { serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/** Vercel cron: re-check pending QPay invoices in case a callback was missed. */
export async function GET(req: NextRequest) {
  const secret = serverEnv().CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const db = createAdminClient();
  const { data } = await db
    .from("payments")
    .select("id")
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString())
    .limit(100);
  const results: Record<string, number> = {};
  for (const p of data ?? []) {
    try {
      const s = await confirmPayment(p.id);
      results[s] = (results[s] ?? 0) + 1;
    } catch {
      results.error = (results.error ?? 0) + 1;
    }
  }
  return NextResponse.json({ ok: true, checked: data?.length ?? 0, results });
}
