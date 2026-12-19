import { FaqForm } from "@/features/faq/components/faq-form";
import { DEFAULT_FAQ_CATEGORY } from "@/features/faq/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Асуулт нэмэх · Түгээмэл асуулт" };

export default async function NewFaqPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("faq_items").select("category").order("position");
  const categories = [...new Set((data ?? []).map((r) => r.category as string))];
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Асуулт нэмэх</h1>
      <FaqForm categories={categories} initial={{ question: "", answerHtml: "", category: categories[0] ?? DEFAULT_FAQ_CATEGORY, isActive: true }} />
    </div>
  );
}
