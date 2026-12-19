import { NextResponse, type NextRequest } from "next/server";
import { canAccessCnc } from "@/features/orders/access";
import { confirmPayment, ensureCncInvoice } from "@/features/payment/service";
import { jsonError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/cnc/[id]/payment">) {
  const { id } = await ctx.params;
  if (!(await canAccessCnc(id, req.nextUrl.searchParams.get("t")))) return jsonError("Олдсонгүй", 404);
  try {
    return NextResponse.json(await ensureCncInvoice(id));
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "CNC_QUOTE_EXPIRED") return jsonError("Үнийн саналын хугацаа дууссан", 409);
    if (msg === "CNC_NOT_PAYABLE") return jsonError("Одоогоор төлөх боломжгүй", 409);
    console.error(e);
    return jsonError("QPay нэхэмжлэх үүсгэж чадсангүй", 502);
  }
}

export async function GET(req: NextRequest, ctx: RouteContext<"/api/cnc/[id]/payment">) {
  const { id } = await ctx.params;
  if (!(await canAccessCnc(id, req.nextUrl.searchParams.get("t")))) return jsonError("Олдсонгүй", 404);
  const db = createAdminClient();
  const { data: p } = await db
    .from("payments")
    .select("id")
    .eq("cnc_request_id", id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (p) await confirmPayment(p.id).catch((e) => console.error(e));
  const { data: c } = await db.from("cnc_requests").select("status").eq("id", id).single();
  return NextResponse.json({ status: c?.status });
}
