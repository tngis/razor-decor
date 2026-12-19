import { z } from "zod";
import { phoneSchema } from "@/lib/phone";

export const plateCustomizationSchema = z.object({
  mainText: z.string().trim().min(1).max(14),
  subText: z.string().trim().max(32).optional(),
  logoPath: z.string().max(300).optional(),
  logoLayout: z.enum(["left", "top", "none"]).optional(),
});

export const addressSchema = z.object({
  province: z.string().trim().min(1, "Аймаг / дүүрэг сонгоно уу").max(60),
  district: z.string().trim().min(1, "Сум / хороо оруулна уу").max(60),
  detail: z.string().trim().min(3, "Дэлгэрэнгүй хаягаа оруулна уу").max(300),
  note: z.string().trim().max(300).optional(),
});

export const checkoutSchema = z
  .object({
    customerName: z.string().trim().min(2, "Нэрээ оруулна уу").max(80),
    phone: phoneSchema,
    email: z.union([z.literal(""), z.email("Имэйл буруу байна")]).optional(),
    phoneToken: z.string().optional(),
    deliveryMethod: z.string().min(1, "Хүргэлтийн арга сонгоно уу"),
    address: addressSchema.optional(),
    pointsToUse: z.number().int().min(0).default(0),
    note: z.string().trim().max(500).optional(),
    acceptTerms: z.literal(true, { error: "Нөхцөлийг зөвшөөрнө үү" }),
    items: z
      .array(
        z.object({
          variantId: z.string().min(1),
          quantity: z.number().int().min(1).max(999),
          customization: plateCustomizationSchema.optional(),
        }),
      )
      .min(1, "Сагс хоосон байна")
      .max(50),
  })
  .refine((v) => v.deliveryMethod === "pickup" || !!v.address, {
    path: ["address"],
    message: "Хүргэлтийн хаягаа оруулна уу",
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;

/** Ulaanbaatar districts first, then aimags. */
export const PROVINCES = [
  "Баянгол",
  "Баянзүрх",
  "Сонгинохайрхан",
  "Сүхбаатар",
  "Хан-Уул",
  "Чингэлтэй",
  "Налайх",
  "Багануур",
  "Багахангай",
  "Архангай",
  "Баян-Өлгий",
  "Баянхонгор",
  "Булган",
  "Говь-Алтай",
  "Говьсүмбэр",
  "Дархан-Уул",
  "Дорноговь",
  "Дорнод",
  "Дундговь",
  "Завхан",
  "Орхон",
  "Өвөрхангай",
  "Өмнөговь",
  "Сүхбаатар аймаг",
  "Сэлэнгэ",
  "Төв",
  "Увс",
  "Ховд",
  "Хөвсгөл",
  "Хэнтий",
];
