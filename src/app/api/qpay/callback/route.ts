import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { confirmPayment } from "@/features/payment/service";
import { serverEnv } from "@/lib/env";

/** QPay calls this when an invoice is paid. We re-check with QPay before trusting it. */
async function handle(req: NextRequest) {
  const paymentId = req.nextUrl.searchParams.get("payment");
  const s = req.nextUrl.searchParams.get("s") ?? "";
  const secret = serverEnv().QPAY_CALLBACK_SECRET;
  const ok = s.length === secret.length && timingSafeEqual(Buffer.from(s), Buffer.from(secret));
  if (!ok || !paymentId) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const status = await confirmPayment(paymentId);
    return NextResponse.json({ ok: true, status });
  } catch (e) {
    console.error("qpay callback", e);
    // 200 so QPay doesn't hammer us; the reconcile cron will retry.
    return NextResponse.json({ ok: false });
  }
}

export const GET = handle;
export const POST = handle;
