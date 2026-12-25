import { CircleHelp, ExternalLink } from "lucide-react";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { PageHeader } from "@/features/admin/ui/page-header";
import { AddQuestion, FaqBoard } from "@/features/faq/components/faq-board";
import { DEFAULT_FAQ_CATEGORY, groupFaq, type FaqItemRow } from "@/features/faq/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Түгээмэл асуулт" };

export default async function AdminFaqPage() {
  await requireRole(["operator", "super_admin"]);
  const db = await createClient();
  const { data, error } = await db.from("faq_items").select("id, question, answer_html, category, position, is_active").order("position").order("created_at");
  if (error) console.error("AdminFaqPage", error);
  const rows = (data ?? []) as FaqItemRow[];
  const groups = groupFaq(rows);
  const add = <AddQuestion categories={groups.map((g) => g.category)} category={groups[0]?.category ?? DEFAULT_FAQ_CATEGORY} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Түгээмэл асуулт"
        count={rows.length}
        description="Тусламжийн хуудсанд бүлгээрээ, энэ дарааллаар гарна. Дараалал, нүдэн тэмдэг дармагц дэлгүүрт солигдоно."
        actions={
          <>
            <Button variant="secondary" size="sm" asChild>
              <a href="/help#faq" target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden />
                Сайтад харах
              </a>
            </Button>
            {rows.length ? add : null}
          </>
        }
      />
      {rows.length && !rows.some((f) => f.is_active) ? (
        <p className="rounded-2xl bg-warning/15 px-4 py-3 text-sm">Бүх асуулт нуугдсан тул тусламжийн хуудсанд дэлгүүрийн үндсэн асуултууд гарч байна.</p>
      ) : null}
      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Асуултуудыг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : groups.length ? (
        <FaqBoard groups={groups} />
      ) : (
        <EmptyState icon={CircleHelp} title="Асуулт алга" description="Асуулт нэмэх хүртэл тусламжийн хуудсанд дэлгүүрийн үндсэн асуултууд гарна." action={add} />
      )}
    </div>
  );
}
