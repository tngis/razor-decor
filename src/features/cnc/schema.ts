import { z } from "zod";
import { phoneSchema } from "@/lib/phone";

export const CNC_MATERIALS = ["Хар төмөр", "Зэвэрдэггүй ган", "Хөнгөн цагаан"] as const;

const fileSchema = z.object({
  path: z.string().max(300),
  name: z.string().max(200),
  size: z.number().int().nonnegative(),
  type: z.string().max(100),
});

const optionalNumber = (max: number, msg: string) =>
  z.preprocess((v) => (v === "" || v === null || Number.isNaN(v) ? undefined : Number(v)), z.number().positive(msg).max(max, msg).optional());

export const cncSchema = z
  .object({
    files: z.array(fileSchema).max(5).default([]),
    descriptionOnly: z.boolean().default(false),
    material: z.enum(CNC_MATERIALS, { error: "Материал сонгоно уу" }),
    thicknessMm: optionalNumber(100, "Зузаан буруу байна"),
    widthMm: optionalNumber(10000, "Өргөн буруу байна"),
    heightMm: optionalNumber(10000, "Өндөр буруу байна"),
    quantity: z.preprocess((v) => Number(v), z.number().int("Бүхэл тоо оруулна уу").min(1, "Дор хаяж 1").max(100000)),
    neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    description: z.string().trim().max(2000).optional(),
    customerName: z.string().trim().min(2, "Нэрээ оруулна уу").max(80),
    phone: phoneSchema,
    phoneToken: z.string().optional(),
  })
  .refine((v) => v.files.length > 0 || (v.descriptionOnly && (v.description?.length ?? 0) >= 10), {
    path: ["files"],
    message: "Файл оруулах эсвэл “Зөвхөн тайлбараар” сонгоод дэлгэрэнгүй тайлбар бичнэ үү",
  });

export type CncInput = z.input<typeof cncSchema>;
