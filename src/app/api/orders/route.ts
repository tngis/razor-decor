import { NextResponse } from "next/server";
import { sameAddress } from "@/features/checkout/address";
import { getDeliveryConfig } from "@/features/checkout/queries";
import { checkoutSchema, detailMissing } from "@/features/checkout/schema";
import { jsonError, parseJson, rpcErrorMessage } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { khorooRequired } from "@/lib/geo/locations";
import { quoteShipping } from "@/lib/geo/zone";
import { signAccess, verifyPhoneToken } from "@/lib/otp";
import { normalizePhone } from "@/lib/phone";
import { takeRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const parsed = await parseJson(req, checkoutSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  // Vonscent: 10 orders per 10 minutes per IP. A reused pending order counts too; that is fine.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const limit = takeRateLimit(`order:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.ok) {
    return jsonError(`Хэт олон захиалга илгээлээ. ${Math.ceil(limit.retryAfterSec / 60)} минутын дараа дахин оролдоно уу.`, 429, { code: "RATE_LIMITED" });
  }

  if (!isSupabaseConfigured) {
    return jsonError("Demo горимд захиалга үүсгэх боломжгүй. Supabase тохируулна уу.", 503);
  }

  const user = await getCurrentUser();
  // Guests must prove they own the phone number (OTP) so orders can be tracked and linked later.
  if (!user && !verifyPhoneToken(input.phoneToken, input.phone, "guest_checkout")) {
    return jsonError("Утасны дугаараа баталгаажуулна уу", 401, { code: "PHONE_UNVERIFIED" });
  }
  if (!user && input.pointsToUse > 0) return jsonError("Оноо ашиглахын тулд нэвтэрнэ үү", 401, { code: "LOGIN_REQUIRED" });

  // Delivery: zone and fee come from the address, never from the client.
  const { shipping } = await getDeliveryConfig();
  let fee = 0;
  let zoneCode: string | null = null;
  let shippingAddress: Record<string, unknown> = { pickup: true };
  if (input.deliveryMethod === "pickup") {
    if (!shipping.pickup.enabled) return jsonError("Очиж авах боломжгүй байна", 409, { code: "PICKUP_DISABLED" });
  } else {
    const a = input.address!;
    if (khorooRequired(a.city, a.district) && !a.khoroo) {
      return jsonError("Хороогоо сонгоно уу", 422, { code: "KHOROO_REQUIRED" });
    }
    const quote = quoteShipping(shipping, a);
    if (!quote.ok) {
      return quote.reason === "undeliverable"
        ? jsonError("Уучлаарай, энэ хаяг руу хүргэлт хийдэггүй.", 409, { code: "ZONE_UNAVAILABLE" })
        : jsonError("Хүргэлтийн хаягаа бүрэн оруулна уу", 422, { code: "ADDRESS_INCOMPLETE" });
    }
    if (!quote.remote && detailMissing(a.detail)) {
      return jsonError("Хаягийн байр, орц, тоотоо оруулна уу.", 422, { code: "DETAIL_REQUIRED" });
    }
    if (quote.remote && !input.note?.trim()) {
      return jsonError("Ачаа очих унаа, буудлын нэрийг бичнэ үү.", 422, { code: "TRANSPORT_REQUIRED" });
    }
    fee = quote.fee;
    zoneCode = quote.zone.code;
    shippingAddress = { city: a.city, district: a.district, khoroo: a.khoroo, detail: quote.remote ? "" : a.detail, remote: quote.remote };
  }

  const db = createAdminClient();
  const { data, error } = await db.rpc("create_order", {
    p: {
      user_id: user?.id ?? null,
      customer_name: input.customerName,
      phone: normalizePhone(input.phone),
      email: input.email || null,
      shipping_address: shippingAddress,
      delivery_method: input.deliveryMethod,
      delivery_fee: fee,
      ship_zone: zoneCode,
      deliver_on: input.deliveryMethod === "delivery" ? input.deliverOn : null,
      note: input.note ?? null,
      points_to_use: input.pointsToUse,
      expected_total: input.expectedTotal,
      request_id: input.requestId,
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
    const [code, detail] = error.message.split(":");
    const extra: Record<string, unknown> = { code };
    if (code === "TOTAL_CHANGED") extra.total = Number(detail);
    if (code === "DELIVERY_DAY_INVALID") extra.earliest = detail;
    if (code === "OUT_OF_STOCK" || code === "VARIANT_UNAVAILABLE") extra.variantId = detail;
    return jsonError(rpcErrorMessage(error.message), known ? 409 : 500, extra);
  }

  const row = (data as { order_id: string; order_number: string; order_total: number }[])[0];

  // The same request id came back (customer returned from the pay page and pressed again
  // without changing anything): reuse that order only while it still waits for payment.
  const { data: state } = await db.from("orders").select("status").eq("id", row.order_id).single();
  if (state && state.status !== "pending_payment") {
    return jsonError("Өмнөх захиалгын хугацаа дууссан байна.", 409, { code: "REQUEST_USED" });
  }

  // Logged-in customers: a new delivery address goes into their address book.
  if (user && input.saveAddress && input.deliveryMethod === "delivery" && input.address) {
    await saveToAddressBook(user.id, input.customerName, normalizePhone(input.phone), input.address).catch((e) =>
      console.error("save address failed", e),
    );
  }

  return NextResponse.json({
    orderId: row.order_id,
    number: row.order_number,
    total: row.order_total,
    accessToken: signAccess("order", row.order_id),
  });
}

async function saveToAddressBook(
  userId: string,
  name: string,
  phone: string,
  a: { city: string; district: string; khoroo: number | null; detail: string },
) {
  const db = createAdminClient();
  const { data: existing } = await db.from("addresses").select("province, district, khoroo, detail").eq("user_id", userId);
  const rows = existing ?? [];
  if (rows.some((r) => sameAddress({ city: r.province, district: r.district, khoroo: r.khoroo, detail: r.detail }, a))) return;
  await db.from("addresses").insert({
    user_id: userId,
    label: a.district || a.city,
    recipient_name: name,
    phone,
    province: a.city,
    district: a.district,
    khoroo: a.khoroo,
    detail: a.detail,
    is_default: rows.length === 0,
  });
}
