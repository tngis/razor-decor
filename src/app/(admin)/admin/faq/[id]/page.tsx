import { notFound } from "next/navigation";
import { z } from "zod";
import { FaqForm } from "@/features/faq/components/faq-form";
import type { FaqItemRow } from "@/features/faq/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Асуулт засах · Түгээмэл асуулт" };

export default async function EditFaqPage({ params }: PageProps<"/admin/faq/[id]">) {
  await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("faq_items").select("id, question, answer_html, category, position, is_active").eq("id", id).maybeSingle(),
    supabase.from("faq_items").select("category").order("position"),
  ]);
  if (!data) notFound();
  const f = data as FaqItemRow;
  const categories = [...new Set((cats ?? []).map((r) => r.category as string))];
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Асуулт засах</h1>
      <FaqForm categories={categories} initial={{ id: f.id, question: f.question, answerHtml: f.answer_html, category: f.category, isActive: f.is_active }} />
    </div>
  );
}
