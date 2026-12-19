import { z } from "zod";

/** Client-safe announcement audience + form schema, shared by the composer and the server actions. */
export const audienceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("all") }),
  z.object({ type: z.literal("recent"), days: z.number().int().min(1).max(3650) }),
]);
export type Audience = z.infer<typeof audienceSchema>;

export const AUDIENCE_OPTIONS: { type: Audience["type"]; label: string; hint: string }[] = [
  { type: "all", label: "Бүх харилцагч", hint: "Бүртгэлтэй бүх харилцагчийн хонхонд очно" },
  { type: "recent", label: "Сүүлийн N хоногт захиалсан", hint: "Энэ хугацаанд төлбөртэй захиалга хийсэн бүртгэлтэй харилцагчид" },
];

const hrefSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || (/^\/(?![/\\])/.test(v)) || /^https:\/\/[^\s]+$/i.test(v), {
    message: "Холбоос / эсвэл https:// -ээр эхэлнэ",
  });

export const announcementSchema = z.object({
  title: z.string().trim().min(1, "Гарчиг оруулна уу").max(120, "Гарчиг 120 тэмдэгтээс ихгүй"),
  body: z.string().trim().max(1000, "Агуулга 1000 тэмдэгтээс ихгүй"),
  href: hrefSchema,
  audience: audienceSchema,
});
export type AnnouncementInput = z.infer<typeof announcementSchema>;

export type StoredAudience = { type: "all" } | { type: "recent"; days: number };

export function describeAudience(a: StoredAudience | null | undefined): string {
  if (a?.type === "all") return "Бүх харилцагч";
  if (a?.type === "recent") return `Сүүлийн ${a.days} хоногт захиалсан`;
  return "—";
}
