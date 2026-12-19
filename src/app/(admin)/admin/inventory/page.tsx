import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { StockAdjust } from "@/features/admin/catalog-ops/stock-adjust";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Үлдэгдэл" };

const FILTERS = { all: "Бүгд", low: "Дуусч буй", out: "Дууссан", inactive: "Идэвхгүй" } as const;
type Filter = keyof typeof FILTERS;

type VariantRow = {
  id: string;
  sku: string;
  options: Record<string, string> | null;
  price: number;
  stock: number;
  reserved: number;
  is_active: boolean;
  product: { id: string; name: string; slug: string; is_active: boolean; product_options: { name: string; position: number }[] } | null;
};

type AdjustmentRow = {
  id: number;
  delta: number;
  stock_before: number;
  stock_after: number;
  note: string;
  created_at: string;
  staff: { full_name: string | null; phone: string | null } | null;
  variant: { id: string; sku: string; options: Record<string, string> | null; product: { name: string } | null } | null;
};

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function AdminInventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const q = (one(sp.q) ?? "").trim();
  const rawFilter = one(sp.filter);
  const filter: Filter = rawFilter && Object.hasOwn(FILTERS, rawFilter) ? (rawFilter as Filter) : "all";
  const tRaw = Number(one(sp.t));
  const threshold = Number.isInteger(tRaw) && tRaw >= 0 && tRaw <= 1000 ? tRaw : 3;
  const variantFilter = one(sp.variant);

  const supabase = await createClient();
  let hq = supabase
    .from("inventory_adjustments")
    .select("id, delta, stock_before, stock_after, note, created_at, staff:profiles(full_name, phone), variant:product_variants(id, sku, options, product:products(name))")
    .order("created_at", { ascending: false })
    .limit(50);
  if (variantFilter && /^[0-9a-f-]{36}$/i.test(variantFilter)) hq = hq.eq("variant_id", variantFilter);

  const [{ data: vdata, error: verror }, { data: hdata, error: herror }] = await Promise.all([
    supabase
      .from("product_variants")
      .select("id, sku, options, price, stock, reserved, is_active, product:products(id, name, slug, is_active, product_options(name, position))")
      .order("sku")
      .limit(5000),
    hq,
  ]);

  const all = ((vdata ?? []) as unknown as VariantRow[]).map((v) => {
    const active = v.is_active && (v.product?.is_active ?? false);
    return {
      ...v,
      label: variantLabel(v.options, v.product?.product_options),
      available: v.stock - v.reserved,
      active,
    };
  });
  all.sort((a, b) => (a.product?.name ?? "").localeCompare(b.product?.name ?? "") || a.sku.localeCompare(b.sku));

  const matches = {
    all: () => true,
    low: (v: (typeof all)[number]) => v.active && v.available > 0 && v.available <= threshold,
    out: (v: (typeof all)[number]) => v.active && v.available <= 0,
    inactive: (v: (typeof all)[number]) => !v.active,
  } satisfies Record<Filter, (v: (typeof all)[number]) => boolean>;
  const counts = Object.fromEntries((Object.keys(FILTERS) as Filter[]).map((f) => [f, all.filter(matches[f]).length])) as Record<Filter, number>;

  const needle = q.toLowerCase();
  const rows = all.filter(
    (v) =>
      matches[filter](v) &&
      (!needle || v.sku.toLowerCase().includes(needle) || (v.product?.name ?? "").toLowerCase().includes(needle) || v.label.toLowerCase().includes(needle)),
  );

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: q || undefined, filter: filter === "all" ? undefined : filter, t: threshold === 3 ? undefined : String(threshold), ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/inventory?${s}` : "/admin/inventory";
  };

  const history = (hdata ?? []) as unknown as AdjustmentRow[];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Үлдэгдэл</h1>
        <p className="text-sm text-muted-foreground">
          Боломжит = үлдэгдэл − түгжигдсэн (төлбөр хүлээж буй захиалга). Үлдэгдэл түгжигдсэн тооноос бага болох боломжгүй; өөрчлөлт бүр тайлантай бүртгэгдэнэ.
        </p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Шүүлтүүр">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <Link
            key={f}
            href={href({ filter: f === "all" ? undefined : f })}
            className={cn("rounded-full border px-3 py-1.5 text-sm", filter === f ? "border-foreground bg-foreground text-background" : "border-border-strong")}
          >
            {FILTERS[f]} <span className="opacity-60">{counts[f]}</span>
          </Link>
        ))}
      </nav>

      <form action="/admin/inventory" className="flex flex-wrap items-end gap-2">
        {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
        <Input name="q" defaultValue={q} placeholder="Бараа, SKU, variant-аар хайх" className="max-w-sm" aria-label="Хайх" />
        <label className="flex items-center gap-2 text-sm">
          Дуусч буй ≤
          <Input name="t" type="number" min={0} max={1000} defaultValue={threshold} className="w-20" aria-label="Дуусч буй босго" />
        </label>
        <Button type="submit" variant="secondary">Шүүх</Button>
      </form>

      {verror ? <p className="text-sm text-danger">Ачаалж чадсангүй: {verror.message}</p> : null}

      <div className="overflow-x-auto rounded border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              {["Бараа / variant", "SKU", "Үнэ", "Үлдэгдэл", "Түгжигдсэн", "Боломжит", ""].map((h, i) => (
                <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((v) => (
              <tr key={v.id} className={cn("align-top hover:bg-muted/50", !v.active && "text-muted-foreground")}>
                <td className="px-4 py-3">
                  <span className="font-semibold">{v.product?.name ?? "—"}</span>
                  <span className="block text-xs text-muted-foreground">{v.label}</span>
                  {!v.active ? <Badge className="mt-1">{v.product?.is_active === false ? "Бараа нуусан" : "Variant идэвхгүй"}</Badge> : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                  <Link href={`${href({ variant: v.id })}#history`} className="hover:underline" title="Түүх харах">{v.sku}</Link>
                </td>
                <td className="whitespace-nowrap px-4 py-3">{formatMNT(v.price)}</td>
                <td className="px-4 py-3 tabular-nums">{v.stock}</td>
                <td className="px-4 py-3 tabular-nums">{v.reserved || "—"}</td>
                <td className="px-4 py-3">
                  <Badge tone={v.available <= 0 ? "danger" : v.available <= threshold ? "warning" : "success"} className="tabular-nums">
                    {v.available}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <StockAdjust key={`${v.id}:${v.stock}:${v.reserved}`} variantId={v.id} sku={v.sku} stock={v.stock} reserved={v.reserved} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <p className="p-6 text-center text-muted-foreground">Тохирох variant алга</p> : null}
      </div>

      <section className="flex flex-col gap-3" id="history">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">Үлдэгдлийн өөрчлөлтийн түүх</h2>
          {variantFilter ? (
            <Link href={href({ variant: undefined })} className="text-sm underline">Бүх variant харах</Link>
          ) : (
            <span className="text-sm text-muted-foreground">Сүүлийн 50. SKU дээр дарж нэг variant-ийн түүхийг харна.</span>
          )}
        </div>
        {herror ? <p className="text-sm text-danger">Түүх ачаалж чадсангүй: {herror.message}</p> : null}
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                {["Огноо", "Бараа", "Өөрчлөлт", "Үлдэгдэл", "Тайлбар", "Ажилтан"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(h.created_at)}</td>
                  <td className="px-4 py-3">
                    {h.variant?.product?.name ?? "—"}
                    <span className="block font-mono text-xs text-muted-foreground">
                      {h.variant?.sku} · {variantLabel(h.variant?.options ?? null)}
                    </span>
                  </td>
                  <td className={cn("whitespace-nowrap px-4 py-3 font-semibold tabular-nums", h.delta > 0 ? "text-success" : "text-danger")}>
                    {h.delta > 0 ? `+${h.delta}` : h.delta}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{h.stock_before} → {h.stock_after}</td>
                  <td className="px-4 py-3">{h.note}</td>
                  <td className="whitespace-nowrap px-4 py-3">{h.staff?.full_name || h.staff?.phone || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!history.length && !herror ? <p className="p-6 text-center text-muted-foreground">Өөрчлөлт бүртгэгдээгүй</p> : null}
        </div>
      </section>
    </div>
  );
}
