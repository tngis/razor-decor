import Link from "next/link";
import { EMPTY_PRODUCT, ProductForm } from "@/features/admin/products/product-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Шинэ бараа" };

export default async function AdminNewProductPage() {
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id, name").order("sort_order");
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:underline">← Бараа</Link>
      <h1 className="text-3xl font-bold">Шинэ бараа</h1>
      <p className="text-sm text-muted-foreground">Үндсэн мэдээллээ хадгалсны дараа сонголт, variant, зураг, шошго нэмнэ.</p>
      <ProductForm initial={EMPTY_PRODUCT} categories={categories ?? []} />
    </div>
  );
}
