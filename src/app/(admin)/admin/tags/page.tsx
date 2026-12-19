import { TagCreateForm, TagsTable, type AdminTagRow } from "@/features/admin/catalog-ops/tag-manager";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Шошго" };

export default async function AdminTagsPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("tags").select("id, slug, name, product_tags(count)").order("name");
  const tags: AdminTagRow[] = (data ?? []).map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    productCount: (t.product_tags as unknown as { count: number }[] | null)?.[0]?.count ?? 0,
  }));
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Шошго</h1>
        <p className="text-sm text-muted-foreground">Бараанд оноох tag-ууд. Tag устгахад холбогдсон бараанаас автоматаар хасагдана.</p>
      </div>
      <TagCreateForm />
      <TagsTable tags={tags} />
    </div>
  );
}
