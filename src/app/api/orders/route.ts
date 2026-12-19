import { NextResponse } from "next/server";
import { checkoutSchema } from "@/features/checkout/schema";
import { jsonError, parseJson, rpcErrorMessage } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { signAccess, verifyPhoneToken } from "@/lib/otp";
import { normalizePhone } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const parsed = await parseJson(req, checkoutSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  if (!isSupabaseConfigured) {
    return jsonError("Demo горимд захиалга үүсгэх боломжгүй. Supabase тохируулна уу.", 503);
  }

  const user = await getCurrentUser();
  // Guests must prove they own the phone number (OTP) so orders can be tracked and linked later.
  if (!user && !verifyPhoneToken(input.phoneToken, input.phone, "guest_checkout")) {
    return jsonError("Утасны дугаараа баталгаажуулна уу", 401);
  }
  if (!user && input.pointsToUse > 0) return jsonError("Оноо ашиглахын тулд нэвтэрнэ үү", 401);

  const db = createAdminClient();
  const { data, error } = await db.rpc("create_order", {
    p: {
      user_id: user?.id ?? null,
      customer_name: input.customerName,
      phone: normalizePhone(input.phone),
      email: input.email || null,
      shipping_address: input.address ?? { pickup: true },
      delivery_method: input.deliveryMethod,
      note: input.note ?? null,
      points_to_use: input.pointsToUse,
      items: input.items.map((i) => ({
        variant_id: i.variantId,
        quantity: i.quantity,
        customization: i.customization ?? null,
      })),
    },
  });

  if (error) {
    const known = error.code === "P0001";
    if (!known) console.error("create_order failed", error);
    return jsonError(rpcErrorMessage(error.message), known ? 409 : 500, { code: error.message.split(":")[0] });
  }

  const row = (data as { order_id: string; order_number: string; order_total: number }[])[0];
  return NextResponse.json({
    orderId: row.order_id,
    number: row.order_number,
    total: row.order_total,
    accessToken: signAccess("order", row.order_id),
  });
}
