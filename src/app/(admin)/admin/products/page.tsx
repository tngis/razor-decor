import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, EmptyState } from "@/components/ui/misc";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Бараа" };

const STATUS = { active: "Идэвхтэй", hidden: "Нуусан" } as const;

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const category = typeof sp.category === "string" ? sp.category : "";
  const status = sp.status === "active" || sp.status === "hidden" ? sp.status : "";

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select("id, slug, name, kind, is_active, is_featured, min_price, sold_count, category_id, category:categories(name), variants:product_variants(stock, reserved), images:product_images(url, position)")
    .order("created_at", { ascending: false })
    .limit(500);
  const term = q.replace(/[%,()"\\*]/g, " ").trim();
  if (term) query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%`);
  if (category === "none") query = query.is("category_id", null);
  else if (/^[0-9a-f-]{36}$/i.test(category)) query = query.eq("category_id", category);
  if (status) query = query.eq("is_active", status === "active");

  const [{ data }, { data: categories }] = await Promise.all([
    query,
    supabase.from("categories").select("id, name").order("sort_order"),
  ]);
  const filtered = Boolean(q || category || status);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Бараа</h1>
        <Button asChild>
          <Link href="/admin/products/new">
            <Plus aria-hidden /> Шинэ бараа
          </Link>
        </Button>
      </div>

      <form className="flex flex-wrap items-end gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="Нэр, slug-аар хайх" aria-label="Хайх" className="h-9 w-64 text-sm" />
        <Select name="category" defaultValue={category} aria-label="Ангилал" className="h-9 w-48 text-sm">
          <option value="">Бүх ангилал</option>
          {(categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          <option value="none">Ангилалгүй</option>
        </Select>
        <Select name="status" defaultValue={status} aria-label="Төлөв" className="h-9 w-36 text-sm">
          <option value="">Бүх төлөв</option>
          <option value="active">{STATUS.active}</option>
          <option value="hidden">{STATUS.hidden}</option>
        </Select>
        <Button type="submit" size="sm" variant="secondary">Шүүх</Button>
        {filtered ? (
          <Button asChild size="sm" variant="ghost">
            <Link href="/admin/products">Цэвэрлэх</Link>
          </Button>
        ) : null}
      </form>

      {!data?.length ? (
        <EmptyState
          title={filtered ? "Бараа олдсонгүй" : "Бараа алга"}
          description={filtered ? "Шүүлтүүрээ өөрчилж үзнэ үү." : "Эхний бараагаа нэмээрэй."}
        />
      ) : (
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                {["Нэр", "Ангилал", "Доод үнэ", "Нөөц / захиалсан", "Зарагдсан", "Төлөв"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((p) => {
                const variants = p.variants as { stock: number; reserved: number }[];
                const images = (p.images as { url: string; position: number }[]).sort((a, b) => a.position - b.position);
                const stock = variants.reduce((s, v) => s + v.stock, 0);
                const reserved = variants.reduce((s, v) => s + v.reserved, 0);
                const cat = p.category as unknown as { name: string } | null;
                return (
                  <tr key={p.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        {images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={images[0].url} alt="" className="size-10 shrink-0 rounded bg-muted object-cover" />
                        ) : (
                          <span className="size-10 shrink-0 rounded bg-muted" aria-hidden />
                        )}
                        <span>
                          <span className="font-semibold hover:underline">{p.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {variants.length} variant{p.kind === "plate" ? " · тохиргоотой" : ""}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">{cat?.name ?? "—"}</td>
                    <td className="px-4 py-3">{variants.length ? formatMNT(p.min_price) : "—"}</td>
                    <td className="px-4 py-3">
                      <span className={stock - reserved <= 0 && variants.length ? "font-semibold text-danger" : undefined}>{stock}</span> / {reserved}
                    </td>
                    <td className="px-4 py-3">{p.sold_count}</td>
                    <td className="px-4 py-3">
                      <Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? STATUS.active : STATUS.hidden}</Badge>
                      {p.is_featured ? <Badge className="ml-1">Онцлох</Badge> : null}
                      {p.is_active ? (
                        <a href={`/products/${p.slug}`} target="_blank" rel="noreferrer" className="ml-2 text-xs text-muted-foreground underline">Харах</a>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
