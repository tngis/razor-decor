import { HeroEditor } from "@/features/admin/content/hero-editor";
import { getHeroLinks } from "@/features/admin/content/hero-links";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Шинэ баннер" };

export default async function NewHeroSlidePage() {
  await requireRole(["operator", "super_admin"]);
  return (
    <HeroEditor
      links={await getHeroLinks()}
      // eslint-disable-next-line react-hooks/purity -- the time of this request
      serverNow={Date.now()}
      initial={{ title: "", subtitle: "", imageUrl: "", ctaLabel: "", ctaHref: "", isActive: false, startsAt: "", endsAt: "" }}
    />
  );
}
