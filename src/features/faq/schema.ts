import { z } from "zod";

export const DEFAULT_FAQ_CATEGORY = "Ерөнхий";

export const faqItemSchema = z.object({
  id: z.guid().optional(),
  question: z.string().trim().min(1, "Асуулт оруулна уу").max(300, "300 тэмдэгтээс ихгүй"),
  answerHtml: z.string().trim().min(1, "Хариулт оруулна уу").max(20_000, "Хариулт хэт урт байна"),
  category: z.string().trim().min(1, "Бүлгийн нэр оруулна уу").max(60, "60 тэмдэгтээс ихгүй"),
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

/**
 * All the questions in order once `id` belongs to `category`: last in its
 * group, while the groups stay where they were. A new group comes last.
 */
export function orderWith(rows: readonly { id: string; category: string }[], id: string, category: string): string[] {
  const groups = new Map<string, string[]>();
  for (const r of rows) groups.set(r.category, [...(groups.get(r.category) ?? []), ...(r.id === id ? [] : [r.id])]);
  groups.set(category, [...(groups.get(category) ?? []), id]);
  return [...groups.values()].flat();
}
