import { z } from "zod";
import { phoneSchema } from "@/lib/phone";

export const plateCustomizationSchema = z.object({
  mainText: z.string().trim().min(1).max(14),
  subText: z.string().trim().max(32).optional(),
  logoPath: z.string().max(300).optional(),
  logoLayout: z.enum(["left", "top", "none"]).optional(),
});

export const shipAddressSchema = z.object({
  city: z.string().trim().min(1, "Хот / аймгаа сонгоно уу").max(60),
  district: z.string().trim().min(1, "Дүүрэг / сумаа сонгоно уу").max(60),
  khoroo: z.number().int().min(1).max(99).nullable(),
  detail: z.string().trim().max(300).default(""),
});

export const checkoutSchema = z
  .object({
    customerName: z.string().trim().min(2, "Нэрээ оруулна уу").max(80),
    phone: phoneSchema,
    email: z.union([z.literal(""), z.email("Имэйл буруу байна")]).optional(),
    phoneToken: z.string().optional(),
    deliveryMethod: z.enum(["delivery", "pickup"]),
    address: shipAddressSchema.optional(),
    deliverOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    pointsToUse: z.number().int().min(0).default(0),
    note: z.string().trim().max(500).optional(),
    saveAddress: z.boolean().default(false),
    /** The total the customer saw; the order is refused with TOTAL_CHANGED if it moved. */
    expectedTotal: z.number().int().min(0),
    /** One id per checkout attempt, so a retried submit never creates two orders. */
    requestId: z.guid(),
    items: z
      .array(
        z.object({
          variantId: z.string().min(1),
          quantity: z.number().int().min(1).max(99),
          customization: plateCustomizationSchema.optional(),
        }),
      )
      .min(1, "Сагс хоосон байна")
      .max(50),
  })
  .refine((v) => v.deliveryMethod === "pickup" || !!v.address, {
    path: ["address"],
    message: "Хүргэлтийн хаягаа оруулна уу",
  })
  .refine((v) => v.deliveryMethod === "pickup" || !!v.deliverOn, {
    path: ["deliverOn"],
    message: "Хүргүүлэх өдөр сонгоно уу",
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;

/** Stripped "12-р хороо" prefix etc.: a door address needs at least building/apartment. */
export function detailMissing(detail: string): boolean {
  return detail.trim().length < 3;
}
