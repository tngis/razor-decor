import { HeroForm } from "@/features/admin/content/hero-form";
import { getCategories } from "@/features/catalog/queries";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Слайд нэмэх · Hero" };

export default async function NewHeroSlidePage() {
  await requireRole(["operator", "super_admin"]);
  const categories = await getCategories();
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Слайд нэмэх</h1>
      <HeroForm
        categories={categories}
        initial={{ title: "", subtitle: "", imageUrl: "", ctaLabel: "", ctaHref: "", isActive: true, startsAt: "", endsAt: "" }}
      />
    </div>
  );
}
