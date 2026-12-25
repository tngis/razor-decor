import { PackageSearch, Plus } from "lucide-react";
import Link from "next/link";
import { ProductsTable } from "@/features/admin/products/products-table";
import { ProductsToolbar } from "@/features/admin/products/products-toolbar";
import { PRODUCTS_PER_PAGE, listAdminProducts, parseProductFilters } from "@/features/admin/products/queries";
import { Button } from "@/features/admin/ui/button";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Бараа" };

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const f = parseProductFilters(await searchParams);
  const supabase = await createClient();
  const [{ rows, total }, { data: categories }] = await Promise.all([listAdminProducts(f), supabase.from("categories").select("id, name").order("sort_order")]);
  const filtering = !!(f.q || f.category || f.status || f.stock || f.featured);
  const href = makeHref("/admin/products", {
    q: f.q,
    category: f.category,
    status: f.status,
    stock: f.stock,
    featured: f.featured ? "1" : "",
    sort: f.sort && f.dir === "desc" ? `${f.sort}-desc` : f.sort,
  });
  leaveEmptyPage(f.page, rows, null, href());
  const add = (
    <Button asChild>
      <Link href="/admin/products/new">
        <Plus aria-hidden />
        Бараа нэмэх
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Бараа" count={total} actions={add} />
      <ProductsToolbar categories={categories ?? []} />
      {rows.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title={filtering ? "Тохирох бараа олдсонгүй" : "Бараа алга"}
          description={filtering ? "Хайлт, шүүлтүүрээ өөрчилж үзнэ үү." : "Эхний барааг нэмээд хувилбар тус бүрийн үнэ, үлдэгдлийг бичихэд дэлгүүр ажиллаж эхэлнэ."}
          action={
            filtering ? (
              <Button variant="secondary" asChild>
                <Link href="/admin/products">Шүүлтүүр цэвэрлэх</Link>
              </Button>
            ) : (
              add
            )
          }
        />
      ) : (
        <>
          <ProductsTable rows={rows} sort={f.sort} dir={f.dir} />
          <Pager page={f.page} perPage={PRODUCTS_PER_PAGE} total={total} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
