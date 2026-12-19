import { z } from "zod";

export const DEFAULT_FAQ_CATEGORY = "Ерөнхий";

export const faqItemSchema = z.object({
  id: z.uuid().optional(),
  question: z.string().trim().min(1, "Асуулт оруулна уу").max(300, "300 тэмдэгтээс ихгүй"),
  answerHtml: z.string().trim().min(1, "Хариулт оруулна уу").max(20_000, "Хэт урт байна"),
  category: z.string().trim().min(1, "Бүлэг оруулна уу").max(60, "60 тэмдэгтээс ихгүй"),
  isActive: z.boolean(),
});

export type FaqItemInput = z.infer<typeof faqItemSchema>;

export type FaqItemRow = {
  id: string;
  question: string;
  answer_html: string;
  category: string;
  position: number;
  is_active: boolean;
};

export type FaqView = { id: string; question: string; answerHtml: string };
export type FaqGroup = { category: string; items: FaqView[] };

/** Groups rows (already ordered by position) keeping the order each group first appears in. */
export function groupFaq<T extends { category: string }>(rows: T[]): { category: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const list = map.get(r.category);
    if (list) list.push(r);
    else map.set(r.category, [r]);
  }
  return [...map].map(([category, items]) => ({ category, items }));
}
