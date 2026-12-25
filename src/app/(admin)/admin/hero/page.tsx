import { AddBanner, HeroBoard } from "@/features/admin/content/hero-board";
import { getHeroLinks } from "@/features/admin/content/hero-links";
import { heroStatus, type HeroSlideRow } from "@/features/admin/content/schemas";
import { PageHeader } from "@/features/admin/ui/page-header";
import { requireRole } from "@/lib/auth";
import { getFlags } from "@/lib/flags";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Нүүрний баннер" };

export default async function AdminHeroPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const [{ data, error }, flags, links] = await Promise.all([supabase.from("hero_slides").select("*").order("position").order("id"), getFlags(), getHeroLinks()]);
  if (error) throw error;
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const now = Date.now();

  return (
    <div className="space-y-10">
      <PageHeader
        title="Нүүрний баннер"
        description="Нүүр хуудасны дээд хоёр карт. Чирж байрыг нь солино: эхнийх нь зүүн талд танилцуулга болж, бусад нь баруун талд ээлжилнэ."
        tip="Нүүр хуудас 5 минут тутам шинэчлэгддэг тул товлосон баннер хэдэн минут хоцорч гарах, буух нь бий. Цаг бүгд Улаанбаатарынх."
        actions={<AddBanner />}
      />
      <HeroBoard slides={(data as HeroSlideRow[]).map((s) => ({ ...s, status: heroStatus(s, now), leadsTo: links.find((l) => l.href === s.cta_href)?.label ?? s.cta_href }))} cncEnabled={flags.cnc_orders} />
    </div>
  );
}
