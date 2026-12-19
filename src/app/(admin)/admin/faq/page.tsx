import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { FaqCategoryActions, FaqRowActions } from "@/features/faq/components/faq-row-actions";
import { groupFaq, type FaqItemRow } from "@/features/faq/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Түгээмэл асуулт" };

export default async function AdminFaqPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("faq_items")
    .select("id, question, answer_html, category, position, is_active")
    .order("position")
    .order("created_at");
  const groups = groupFaq((data ?? []) as FaqItemRow[]);

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Түгээмэл асуулт</h1>
          <p className="text-sm text-muted-foreground">
            Тусламжийн хуудасны (<a href="/help#faq" target="_blank" rel="noreferrer" className="underline">/help#faq</a>) асуулт, хариултууд. Бүлгээр болон дарааллаар харагдана.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/faq/new">Асуулт нэмэх</Link>
        </Button>
      </div>

      {error ? <p className="rounded bg-danger/10 p-3 text-sm text-danger">Ачаалж чадсангүй: {error.message}</p> : null}

      {groups.length ? (
        groups.map((g, gi) => (
          <section key={g.category} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">
                {g.category} <span className="text-sm font-normal text-muted-foreground">({g.items.length})</span>
              </h2>
              {groups.length > 1 ? <FaqCategoryActions category={g.category} isFirst={gi === 0} isLast={gi === groups.length - 1} /> : null}
            </div>
            <ul className="divide-y rounded border">
              {g.items.map((f, i) => (
                <li key={f.id} className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/faq/${f.id}`} className="font-semibold hover:underline">{f.question}</Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {f.is_active ? <Badge tone="success">Харагдаж байна</Badge> : <Badge>Нуусан</Badge>}
                      <span className="line-clamp-1">{f.answer_html.replace(/<[^>]+>/g, " ").slice(0, 140)}</span>
                    </div>
                  </div>
                  <FaqRowActions id={f.id} isActive={f.is_active} isFirst={i === 0} isLast={i === g.items.length - 1} />
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <EmptyState title="Асуулт алга" description="Асуулт нэмэх хүртэл тусламжийн хуудсанд үндсэн асуултууд харагдана." />
      )}
      <p className="text-xs text-muted-foreground">Дэлгүүрийн хуудас 5 минут хүртэл кэшлэгддэг ч хадгалах үед шууд шинэчлэгдэнэ.</p>
    </div>
  );
}
