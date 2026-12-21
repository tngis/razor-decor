import { randomUUID } from "node:crypto";
import Link from "next/link";
import { NewProductForm } from "@/features/admin/products/new-product-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Шинэ бараа" };

export default async function AdminNewProductPage() {
  const supabase = await createClient();
  const [{ data: categories }, { data: tags }] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("tags").select("id, name").order("name"),
  ]);
  // Images are uploaded before the product exists, into products/<draftId>/; the product is created with this id.
  const draftId = randomUUID();
  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:underline">← Бараа</Link>
      <h1 className="text-3xl font-bold">Шинэ бараа</h1>
      <NewProductForm draftId={draftId} categories={categories ?? []} tags={tags ?? []} />
    </div>
  );
}
