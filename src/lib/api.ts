import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function parseJson<T extends z.ZodType>(req: Request, schema: T) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { ok: false as const, response: jsonError("Буруу хүсэлт") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false as const,
      response: jsonError(parsed.error.issues[0]?.message ?? "Буруу өгөгдөл", 422, {
        fields: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      }),
    };
  }
  return { ok: true as const, data: parsed.data as z.infer<T> };
}

/** Map Postgres RPC errors (raised as 'CODE:detail') to friendly Mongolian messages. */
export function rpcErrorMessage(message: string) {
  const code = message.split(":")[0];
  const map: Record<string, string> = {
    EMPTY_CART: "Сагс хоосон байна",
    OUT_OF_STOCK: "Зарим бараа нөөцөд хүрэлцэхгүй байна",
    VARIANT_UNAVAILABLE: "Зарим бараа худалдаанаас гарсан байна",
    VARIANT_NOT_FOUND: "Зарим бараа олдсонгүй",
    INVALID_DELIVERY_METHOD: "Хүргэлтийн арга буруу байна",
    POINTS_REQUIRE_LOGIN: "Оноо ашиглахын тулд нэвтэрнэ үү",
    INVALID_QUANTITY: "Тоо ширхэг буруу байна",
    TOO_MANY_ITEMS: "Нэг захиалгад хэт олон бараа байна",
    DELIVERY_DAY_REQUIRED: "Хүргүүлэх өдөр сонгоно уу",
    DELIVERY_DAY_INVALID: "Сонгосон хүргэх өдөр боломжгүй болсон байна. Өөр өдөр сонгоно уу.",
    DELIVERY_DAY_BLOCKED: "Сонгосон өдөр дотоод ажилтай тул хүргэлт хийхгүй. Өөр өдөр сонгоно уу.",
    TOTAL_CHANGED: "Үнэ өөрчлөгдсөн тул нийт дүн шинэчлэгдлээ. Шинэ дүнг шалгаад дахин захиална уу.",
  };
  return map[code] ?? "Алдаа гарлаа. Дахин оролдоно уу.";
}
