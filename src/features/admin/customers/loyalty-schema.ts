import { z } from "zod";

/** As typed. An empty field is an error, not a 0. */
export const loyaltySettingsSchema = z.object({
  earnPercent: z
    .string()
    .trim()
    .min(1, "Хувиа оруулна уу")
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(
      z
        .number({ error: "Тоо байна" })
        .min(0, "0-ээс бага байж болохгүй")
        .max(50, "50%-аас их байж болохгүй")
        .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "Таслалын ард 2 хүртэл орон"),
    ),
  pointValue: z
    .string()
    .trim()
    .min(1, "Үнээ оруулна уу")
    .transform(Number)
    .pipe(z.number({ error: "Тоо байна" }).int("Бүхэл тоо байна").min(1, "Хамгийн багадаа 1").max(1000, "1000-аас ихгүй")),
});

export type LoyaltySettingsInput = z.input<typeof loyaltySettingsSchema>;
