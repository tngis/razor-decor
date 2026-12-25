import { randomUUID } from "node:crypto";
import { NewProductForm } from "@/features/admin/products/new-product-form";
import { BackLink } from "@/features/admin/ui/back-link";
import { PageHeader } from "@/features/admin/ui/page-header";
import { isImageAiConfigured } from "@/lib/ai/openai-images";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Шинэ бараа" };

export default async function AdminNewProductPage() {
  const supabase = await createClient();
  const [{ data: categories }, { data: tags }] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("tags").select("id, name").order("name"),
  ]);
  return (
    <div className="space-y-6">
      <BackLink href="/admin/products">Бараа</BackLink>
      <PageHeader title="Шинэ бараа нэмэх" />
      {/* Pictures are uploaded before the product exists, under the id it will be created with. */}
      <NewProductForm draftId={randomUUID()} categories={categories ?? []} tags={tags ?? []} aiEnabled={isImageAiConfigured()} />
    </div>
  );
}
