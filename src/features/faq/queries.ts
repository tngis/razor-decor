import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { FALLBACK_FAQ } from "./fallback";
import { groupFaq, type FaqGroup, type FaqItemRow } from "./schema";

/** Active FAQ items grouped by category. Falls back to the built-in list when the table is empty or missing. */
export const getFaqGroups = cache(async (): Promise<FaqGroup[]> => {
  if (!isSupabaseConfigured) return FALLBACK_FAQ;
  const { data, error } = await createPublicClient()
    .from("faq_items")
    .select("id, question, answer_html, category, position, is_active")
    .eq("is_active", true)
    .order("position")
    .order("created_at");
  if (error || !data?.length) return FALLBACK_FAQ;
  return groupFaq(
    (data as FaqItemRow[]).map((r) => ({ id: r.id, question: r.question, answerHtml: r.answer_html, category: r.category })),
  ).map((g) => ({ category: g.category, items: g.items.map(({ id, question, answerHtml }) => ({ id, question, answerHtml })) }));
});
