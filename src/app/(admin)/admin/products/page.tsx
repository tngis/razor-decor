import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, EmptyState } from "@/components/ui/misc";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { ProductRowActions } from "@/features/admin/products/row-actions";
import { CardStats, DesktopTable, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import { available, LOW_STOCK_THRESHOLD, STOCK_LABEL, STOCK_TONE, stockState, type RowProduct, type StockState } from "@/features/admin/products/stock";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Бараа" };

const STATUS = { active: "Идэвхтэй", hidden: "Нуусан" } as const;
const STOCK_FILTER = { low: "Дуусч буй", out: "Дууссан" } as const;

type VariantRow = {
  id: string;
  sku: string;
  options: Record<string, string> | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  reserved: number;
  is_active: boolean;
};

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const category = typeof sp.category === "string" ? sp.category : "";
  const status = sp.status === "active" || sp.status === "hidden" ? sp.status : "";
  const stockFilter = sp.stock === "low" || sp.stock === "out" ? sp.stock : "";

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select("id, slug, name, kind, is_active, is_featured, min_price, sold_count, category_id, category:categories(name), variants:product_variants(id, sku, options, price, compare_at_price, stock, reserved, is_active), product_options(name, position), images:product_images(url, position)")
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
  const filtered = Boolean(q || category || status || stockFilter);

  // A product is «low»/«out» when any of its selling variants is.
  const products = (data ?? [])
    .map((p) => {
      const order = ((p.product_options ?? []) as { name: string; position: number }[]).sort((a, b) => a.position - b.position);
      const variants = (p.variants as VariantRow[])
        .map((v) => ({
          id: v.id,
          sku: v.sku,
          label: variantLabel(v.options, order),
          options: v.options ?? {},
          price: v.price,
          compareAtPrice: v.compare_at_price,
          stock: v.stock,
          reserved: v.reserved,
          isActive: v.is_active,
        }))
        .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.sku.localeCompare(b.sku));
      const row: RowProduct = {
        id: p.id,
        name: p.name,
        slug: p.slug,
        isActive: p.is_active,
        isFeatured: p.is_featured,
        optionNames: order.map((o) => o.name),
        variants,
      };
      const selling = variants.filter((v) => v.isActive);
      const worst: StockState = selling.some((v) => stockState(available(v)) === "out")
        ? "out"
        : selling.some((v) => stockState(available(v)) === "low")
          ? "low"
          : "ok";
      const images = ((p.images ?? []) as { url: string; position: number }[]).sort((a, b) => a.position - b.position);
      return {
        p,
        row,
        selling,
        worst,
        image: images[0]?.url ?? null,
        stock: selling.reduce((s, v) => s + v.stock, 0),
        reserved: selling.reduce((s, v) => s + v.reserved, 0),
        outCount: selling.filter((v) => available(v) <= 0).length,
        categoryName: (p.category as unknown as { name: string } | null)?.name ?? null,
      };
    })
    .filter((x) => !stockFilter || (x.p.is_active && x.worst === stockFilter));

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

      <form className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end" role="search">
        <Input name="q" defaultValue={q} placeholder="Нэр, slug-аар хайх" aria-label="Хайх" className="col-span-2 h-10 text-sm sm:h-9 sm:w-64" />
        <Select name="category" defaultValue={category} aria-label="Ангилал" className="h-10 text-sm sm:h-9 sm:w-48">
          <option value="">Бүх ангилал</option>
          {(categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          <option value="none">Ангилалгүй</option>
        </Select>
        <Select name="status" defaultValue={status} aria-label="Төлөв" className="h-10 text-sm sm:h-9 sm:w-36">
          <option value="">Бүх төлөв</option>
          <option value="active">{STATUS.active}</option>
          <option value="hidden">{STATUS.hidden}</option>
        </Select>
        <Select name="stock" defaultValue={stockFilter} aria-label="Үлдэгдэл" className="h-10 text-sm sm:h-9 sm:w-40">
          <option value="">Бүх үлдэгдэл</option>
          <option value="low">{STOCK_FILTER.low} (≤{LOW_STOCK_THRESHOLD})</option>
          <option value="out">{STOCK_FILTER.out}</option>
        </Select>
        <Button type="submit" size="sm" variant="secondary" className="h-10 sm:h-9">Шүүх</Button>
        {filtered ? (
          <Button asChild size="sm" variant="ghost" className="col-span-2 h-10 sm:h-9">
            <Link href="/admin/products">Цэвэрлэх</Link>
          </Button>
        ) : null}
      </form>

      {!products.length ? (
        <EmptyState
          title={filtered ? "Бараа олдсонгүй" : "Бараа алга"}
          description={filtered ? "Шүүлтүүрээ өөрчилж үзнэ үү." : "Эхний бараагаа нэмээрэй."}
        />
      ) : (
        <>
          <DesktopTable>
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  {["Нэр", "Ангилал", "Доод үнэ", "Үлдэгдэл", "Зарагдсан", "Төлөв", ""].map((h, i) => (
                    <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((x) => (
                  <tr key={x.p.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/products/${x.p.id}`} className="flex items-center gap-3">
                        <Thumb url={x.image} className="size-10" />
                        <span>
                          <span className="font-semibold hover:underline">{x.p.name}</span>
                          <span className="block text-xs text-muted-foreground">{variantCount(x)}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">{x.categoryName ?? "—"}</td>
                    <td className="px-4 py-3">{x.row.variants.length ? formatMNT(x.p.min_price) : "—"}</td>
                    <td className="px-4 py-3">
                      <StockCell x={x} />
                    </td>
                    <td className="px-4 py-3">{x.p.sold_count}</td>
                    <td className="px-4 py-3">
                      <StatusBadges x={x} />
                      {x.p.is_active ? (
                        <a href={`/products/${x.p.slug}`} target="_blank" rel="noreferrer" className="ml-2 text-xs text-muted-foreground underline">Харах</a>
                      ) : null}
                    </td>
                    <td className="px-2 py-3 text-right">
                      <ProductRowActions product={x.row} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DesktopTable>

          <MobileCards label="Барааны жагсаалт">
            {products.map((x) => (
              <MobileCard key={x.p.id}>
                {/* The picture leads the card: it identifies a product at a glance (vonscent). */}
                <div className="flex items-start gap-3">
                  <Link href={`/admin/products/${x.p.id}`} className="shrink-0" tabIndex={-1} aria-hidden>
                    <Thumb url={x.image} className="size-16" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    {x.categoryName ? (
                      <p className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground">{x.categoryName}</p>
                    ) : null}
                    <Link href={`/admin/products/${x.p.id}`} className="block font-semibold leading-snug">
                      {x.p.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{variantCount(x)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadges x={x} />
                  </div>
                </div>
                {/* The same numbers the stock dialog opens with. */}
                <CardStats
                  items={[
                    { label: "Доод үнэ", value: x.row.variants.length ? formatMNT(x.p.min_price) : "—" },
                    {
                      label: "Боломжит",
                      value: x.selling.length ? (
                        <Badge tone={STOCK_TONE[x.worst]} className="tabular-nums">{x.stock - x.reserved}</Badge>
                      ) : (
                        "—"
                      ),
                    },
                    { label: "Зарагдсан", value: x.p.sold_count },
                  ]}
                />
                {x.selling.length && (x.reserved || x.outCount) ? (
                  <p className="-mt-1 text-xs text-muted-foreground">
                    {x.stock} нөөц{x.reserved ? ` · ${x.reserved} түгжигдсэн` : ""}
                    {x.selling.length > 1 && x.outCount ? ` · ${x.outCount}/${x.selling.length} variant дууссан` : ""}
                  </p>
                ) : null}
                <ProductRowActions product={x.row} variant="block" />
              </MobileCard>
            ))}
          </MobileCards>
        </>
      )}
    </div>
  );
}

type ListItem = {
  p: { kind: string; is_active: boolean; is_featured: boolean };
  row: RowProduct;
  selling: RowProduct["variants"];
  worst: StockState;
  stock: number;
  reserved: number;
  outCount: number;
};

function Thumb({ url, className }: { url: string | null; className: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={`${className} shrink-0 rounded bg-muted object-cover`} />
  ) : (
    <span className={`${className} block shrink-0 rounded bg-muted`} aria-hidden />
  );
}

function variantCount(x: ListItem) {
  return `${x.row.variants.length} variant${x.p.kind === "plate" ? " · тохиргоотой" : ""}`;
}

function StockCell({ x }: { x: ListItem }) {
  if (!x.selling.length) return <span className="text-muted-foreground">—</span>;
  return (
    <>
      <Badge tone={STOCK_TONE[x.worst]} className="tabular-nums" title={STOCK_LABEL[x.worst]}>
        {x.stock - x.reserved}
      </Badge>
      <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
        {x.stock} нөөц{x.reserved ? ` · ${x.reserved} түгжигдсэн` : ""}
        {x.selling.length > 1 && x.outCount ? ` · ${x.outCount}/${x.selling.length} дууссан` : ""}
      </span>
    </>
  );
}

function StatusBadges({ x }: { x: ListItem }) {
  return (
    <>
      <Badge tone={x.p.is_active ? "success" : "neutral"}>{x.p.is_active ? STATUS.active : STATUS.hidden}</Badge>
      {x.p.is_featured ? <Badge className="ml-1">Онцлох</Badge> : null}
    </>
  );
}
