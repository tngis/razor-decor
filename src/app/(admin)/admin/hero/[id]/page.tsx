import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { HeroEditor } from "@/features/admin/content/hero-editor";
import { getHeroLinks } from "@/features/admin/content/hero-links";
import { toUbInput, type HeroSlideRow } from "@/features/admin/content/schemas";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const getSlide = cache(async (id: string) => {
  await requireRole(["operator", "super_admin"]);
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("hero_slides").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as HeroSlideRow | null;
});

export async function generateMetadata({ params }: PageProps<"/admin/hero/[id]">): Promise<Metadata> {
  const s = await getSlide((await params).id);
  return { title: s ? `${s.title} · Нүүрний баннер` : "Баннер олдсонгүй" };
}

export default async function EditHeroSlidePage({ params }: PageProps<"/admin/hero/[id]">) {
  const [s, links] = await Promise.all([getSlide((await params).id), getHeroLinks()]);
  if (!s) notFound();
  return (
    <HeroEditor
      links={links}
      // eslint-disable-next-line react-hooks/purity -- the time of this request
      serverNow={Date.now()}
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
  );
}
