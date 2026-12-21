import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { RECEIPT_BUCKET } from "@/features/admin/finance/costs/schemas";
import { jsonError } from "@/lib/api";
import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** GET /api/admin/costs/receipt/{costId} → 302 to a 5-minute signed URL of the private receipt. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/admin/costs/receipt/[id]">) {
  const profile = await getProfile();
  if (!profile || !isStaff(profile.role)) return jsonError("Эрх хүрэхгүй", 403);

  const { id } = await ctx.params;
  if (!z.guid().safeParse(id).success) return jsonError("Буруу ID", 422);

  // Session client: RLS (staff read on costs + finance-receipts objects) is enforced again here.
  const supabase = await createClient();
  const { data: cost, error } = await supabase.from("costs").select("receipt_path").eq("id", id).maybeSingle();
  if (error) return jsonError("Алдаа гарлаа", 500);
  const path = cost?.receipt_path as string | null | undefined;
  if (!path) return jsonError("Баримт олдсонгүй", 404);

  const { data: signed, error: signErr } = await supabase.storage.from(RECEIPT_BUCKET).createSignedUrl(path, 300);
  if (signErr || !signed) return jsonError("Баримт олдсонгүй", 404);

  const res = NextResponse.redirect(signed.signedUrl, 302);
  res.headers.set("cache-control", "no-store");
  return res;
}
