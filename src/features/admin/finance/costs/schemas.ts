import { z } from "zod";

/* Shared by the client form, server actions and the CSV route. */

export const PAYMENT_METHODS = ["transfer", "cash", "card", "qpay", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  transfer: "Шилжүүлэг",
  cash: "Бэлэн",
  card: "Карт",
  qpay: "QPay",
  other: "Бусад",
};

export const RECEIPT_BUCKET = "finance-receipts";
export const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
/** Must match the check constraint on costs.receipt_path. */
export const RECEIPT_PATH_RE = /^receipts\/\d{4}\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf)$/;

export const MAX_COST_AMOUNT = 2_000_000_000;

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Огноо буруу байна")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), "Огноо буруу байна");

export const costSchema = z.object({
  id: z.guid().optional(),
  date: day,
  categoryId: z.uuid("Ангилал сонгоно уу"),
  amount: z
    .number("Дүн оруулна уу")
    .int("Бүхэл тоо оруулна уу")
    .min(1, "Дүн 0-ээс их байна")
    .max(MAX_COST_AMOUNT, "Дүн хэт их байна"),
  description: z.string().trim().max(500, "500 тэмдэгтээс ихгүй"),
  vendor: z.string().trim().max(120, "120 тэмдэгтээс ихгүй"),
  paymentMethod: z.enum(PAYMENT_METHODS),
  isRecurring: z.boolean(),
  receiptPath: z.string().refine((v) => v === "" || RECEIPT_PATH_RE.test(v), "Баримтын файл буруу байна"),
});

export type CostInput = z.infer<typeof costSchema>;

export const categorySchema = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(1, "Нэр оруулна уу").max(80, "80 тэмдэгтээс ихгүй"),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9_]{1,39}$/, "Латин үсгээр эхэлнэ: латин жижиг үсэг, тоо, _ (2–40 тэмдэгт)"),
  sort: z.number("Дараалал оруулна уу").int("Бүхэл тоо оруулна уу").min(0, "0-ээс багагүй").max(10000, "10000-аас ихгүй"),
  isActive: z.boolean(),
});

export type CategoryInput = z.infer<typeof categorySchema>;

export const unitCostSchema = z.object({
  variantId: z.guid(),
  /** null clears the unit cost. */
  costPrice: z.number().int().min(0).max(MAX_COST_AMOUNT).nullable(),
});
