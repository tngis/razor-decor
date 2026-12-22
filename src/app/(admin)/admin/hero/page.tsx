import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { HeroRowActions } from "@/features/admin/content/hero-row-actions";
import { HeroCards, type HeroSlideView } from "@/features/admin/content/hero-cards";
import { HERO_STATUS_LABEL, heroStatus, type HeroSlideRow, type HeroStatus } from "@/features/admin/content/schemas";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Hero слайд" };

const TONE: Record<HeroStatus, "success" | "warning" | "neutral" | "danger"> = {
  live: "success",
  scheduled: "warning",
  ended: "danger",
  hidden: "neutral",
};

export default async function AdminHeroPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("hero_slides").select("*").order("position").order("id");
  const slides = (data ?? []) as HeroSlideRow[];
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const now = Date.now();
  const live: HeroSlideView[] = slides
    .filter((s) => heroStatus(s, now) === "live")
    .map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, imageUrl: s.image_url, ctaLabel: s.cta_label, ctaHref: s.cta_href }));

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Hero слайд</h1>
          <p className="text-sm text-muted-foreground">Нүүр хуудасны дээд хоёр карт. Эхний слайд зүүн талын танилцуулга, дараагийнх нь баруун талын сурталчилгаа болно. Сурталчилгаа олон бол ээлжилж харагдана.</p>
        </div>
        <Button asChild>
          <Link href="/admin/hero/new">Слайд нэмэх</Link>
        </Button>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Одоо харагдаж буй байдал</h2>
        <HeroCards slides={live} preview />
        {live.length === 1 ? <p className="text-sm text-muted-foreground">Хоёр дахь слайд нэмэх хүртэл баруун талд үндсэн сурталчилгаа харагдана.</p> : null}
        {!live.length ? (
          <p className="text-sm text-muted-foreground">Идэвхтэй слайд байхгүй тул үндсэн хоёр карт харагдаж байна.</p>
        ) : null}
        <p className="text-xs text-muted-foreground">Дэлгүүрийн нүүр хуудас 5 минут хүртэл кэшлэгддэг тул товлосон слайд хэдэн минутын зөрүүтэй гарч болно.</p>
      </section>

      {slides.length ? (
        <ul className="divide-y rounded border">
          {slides.map((s, i) => {
            const status = heroStatus(s, now);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-4 p-4">
                {s.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.image_url} alt="" className="h-16 w-24 shrink-0 rounded object-cover" />
                ) : (
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground">Зураггүй</div>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/hero/${s.id}`} className="font-semibold hover:underline">{s.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge tone={TONE[status]}>{HERO_STATUS_LABEL[status]}</Badge>
                    {s.starts_at || s.ends_at ? (
                      <span>
                        {s.starts_at ? formatDateTime(s.starts_at) : "…"} – {s.ends_at ? formatDateTime(s.ends_at) : "…"}
                      </span>
                    ) : (
                      <span>Хугацаагүй</span>
                    )}
                    {s.cta_href ? <span className="font-mono">→ {s.cta_href}</span> : null}
                  </div>
                </div>
                <HeroRowActions id={s.id} isActive={s.is_active} isFirst={i === 0} isLast={i === slides.length - 1} />
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Слайд алга" description="Эхний слайдаа нэмээрэй. Нэмэх хүртэл нүүр хуудсанд үндсэн хоёр карт харагдана." />
      )}
      <p className="text-xs text-muted-foreground">Цагийг Улаанбаатарын цагаар харуулав.</p>
    </div>
  );
}
