import { TagManager, type AdminTag } from "@/features/admin/catalog-ops/tag-manager";
import { PageHeader } from "@/features/admin/ui/page-header";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Шошго" };

export default async function AdminTagsPage() {
  await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase.from("tags").select("id, slug, name, product_tags(count)").order("name");
  if (error) throw new Error(`tags: ${error.message}`);
  const tags: AdminTag[] = data.map((t) => ({ id: t.id, slug: t.slug, name: t.name, productCount: (t.product_tags as unknown as { count: number }[])[0]?.count ?? 0 }));
  return (
    <div className="space-y-6">
      <PageHeader title="Шошго" count={tags.length} description="Бараанд оноох шошго. Нэр дээр нь дарж засна." />
      <TagManager tags={tags} />
    </div>
  );
}
