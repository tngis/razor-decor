import { Badge } from "@/components/ui/misc";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Бараа" };

export default async function AdminProductsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, slug, name, kind, is_active, is_featured, min_price, sold_count, category:categories(name), variants:product_variants(stock, reserved)")
    .order("created_at", { ascending: false });
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold">Бараа</h1>
      <p className="text-sm text-muted-foreground">Бараа нэмэх, засах (Tiptap тайлбар, зураг, variant) форм дараагийн алхамд нэмэгдэнэ. Одоогоор Supabase Studio-оос засна.</p>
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
            {(data ?? []).map((p) => {
              const variants = p.variants as { stock: number; reserved: number }[];
              const stock = variants.reduce((s, v) => s + v.stock, 0);
              const reserved = variants.reduce((s, v) => s + v.reserved, 0);
              const cat = p.category as unknown as { name: string } | null;
              return (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <a href={`/products/${p.slug}`} target="_blank" className="font-semibold hover:underline">{p.name}</a>
                    <span className="block text-xs text-muted-foreground">{variants.length} variant{p.kind === "plate" ? " · тохиргоотой" : ""}</span>
                  </td>
                  <td className="px-4 py-3">{cat?.name ?? "—"}</td>
                  <td className="px-4 py-3">{formatMNT(p.min_price)}</td>
                  <td className="px-4 py-3">{stock} / {reserved}</td>
                  <td className="px-4 py-3">{p.sold_count}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Идэвхтэй" : "Нуусан"}</Badge>
                    {p.is_featured ? <Badge className="ml-1">Онцлох</Badge> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
