import { notFound } from "next/navigation";
import { z } from "zod";
import { HeroForm } from "@/features/admin/content/hero-form";
import { toUbInput, type HeroSlideRow } from "@/features/admin/content/schemas";
import { getCategories } from "@/features/catalog/queries";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Слайд засах · Hero" };

export default async function EditHeroSlidePage({ params }: PageProps<"/admin/hero/[id]">) {
  await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [{ data }, categories] = await Promise.all([supabase.from("hero_slides").select("*").eq("id", id).maybeSingle(), getCategories()]);
  if (!data) notFound();
  const s = data as HeroSlideRow;
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Слайд засах</h1>
      <HeroForm
        categories={categories}
        initial={{
          id: s.id,
          title: s.title,
          subtitle: s.subtitle ?? "",
          imageUrl: s.image_url ?? "",
          ctaLabel: s.cta_label ?? "",
          ctaHref: s.cta_href ?? "",
          isActive: s.is_active,
          startsAt: toUbInput(s.starts_at),
          endsAt: toUbInput(s.ends_at),
        }}
      />
    </div>
  );
}
