import { NextResponse, type NextRequest } from "next/server";
import { canAccessOrder } from "@/features/orders/access";
import { confirmPayment, ensureOrderInvoice } from "@/features/payment/service";
import { jsonError } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

/** Create (or reuse) the QPay invoice for an unpaid order. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/orders/[id]/payment">) {
  const { id } = await ctx.params;
  const t = req.nextUrl.searchParams.get("t");
  if (!(await canAccessOrder(id, t))) return jsonError("Захиалга олдсонгүй", 404);
  try {
    return NextResponse.json(await ensureOrderInvoice(id));
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "ORDER_NOT_PAYABLE") return jsonError("Энэ захиалгыг төлөх боломжгүй", 409);
    console.error("ensureOrderInvoice", e);
    return jsonError("QPay нэхэмжлэх үүсгэж чадсангүй. Дахин оролдоно уу.", 502);
  }
}

/** Poll payment status ("Төлбөр шалгах"). */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/orders/[id]/payment">) {
  const { id } = await ctx.params;
  const t = req.nextUrl.searchParams.get("t");
  if (!(await canAccessOrder(id, t))) return jsonError("Захиалга олдсонгүй", 404);

  const db = createAdminClient();
  const { data: order } = await db.from("orders").select("status").eq("id", id).single();
  if (order?.status !== "pending_payment") return NextResponse.json({ orderStatus: order?.status });

  const { data: p } = await db
    .from("payments")
    .select("id")
    .eq("order_id", id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  let paymentStatus = "none";
  if (p) {
    try {
      paymentStatus = await confirmPayment(p.id);
    } catch (e) {
      console.error("confirmPayment", e);
      paymentStatus = "pending";
    }
  }
  const { data: after } = await db.from("orders").select("status").eq("id", id).single();
  return NextResponse.json({ orderStatus: after?.status, paymentStatus });
}
