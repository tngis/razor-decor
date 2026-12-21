import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { Pager } from "@/features/admin/customers/pager";
import { UNIT_COSTS_PER_PAGE, listUnitCosts } from "@/features/admin/finance/costs/queries";
import { UnitCostInput } from "@/features/admin/finance/costs/unit-cost-input";
import { firstParam } from "@/features/admin/finance/range";
import { requireRole } from "@/lib/auth";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CardStats, DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import { cn } from "@/lib/utils";

export const metadata = { title: "Барааны өртөг" };

export default async function AdminUnitCostsPage({ searchParams }: PageProps<"/admin/finance/costs/unit">) {
  await requireRole(["operator", "super_admin"]);
  const params = await searchParams;
  const q = (firstParam(params.q) ?? "").slice(0, 60);
  const missing = firstParam(params.missing) === "1";
  const page = Math.max(0, Math.min(10_000, Number.parseInt(firstParam(params.page) ?? "0", 10) || 0));

  const supabase = await createClient();
  const r = await listUnitCosts(supabase, { q, missing, page });
  const href = (p: number, overrides: { missing?: boolean } = {}) => {
    const m = overrides.missing ?? missing;
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (m) sp.set("missing", "1");
    if (p) sp.set("page", String(p));
    const s = sp.toString();
    return `/admin/finance/costs/unit${s ? `?${s}` : ""}`;
  };
  const coverage = r.variants ? Math.round((r.costed / r.variants) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/finance/costs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Зардал
      </Link>
      <div>
        <h1 className="text-3xl font-bold">Барааны өртөг</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Нэг ширхэгийн өртөг (материал, зүсэлт, будаг г.м.). Борлуулсан барааны өртөг (COGS) болон ашгийн тооцоонд одоогийн утгаар орно.
          Хоосон үлдээвэл &quot;өртөг тодорхойгүй&quot; гэж тооцогдоно. Зөвхөн ажилтнууд харна.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded border p-4 sm:flex-row sm:items-end sm:justify-between">
        <form action="/admin/finance/costs/unit" method="get" className="flex flex-wrap items-end gap-2">
          {missing ? <input type="hidden" name="missing" value="1" /> : null}
          <Input type="search" name="q" defaultValue={q} placeholder="Бараа эсвэл SKU" className="h-9 w-64 text-sm" aria-label="Хайх" />
          <Button type="submit" size="sm" variant="outline">
            Хайх
          </Button>
        </form>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            Өртөгтэй: {r.costed}/{r.variants} хувилбар ({coverage}%)
          </span>
          <nav className="flex gap-2" aria-label="Шүүлтүүр">
            <Link href={href(0, { missing: false })} className={cn("rounded-full border px-3 py-1.5", !missing ? "border-foreground bg-foreground text-background" : "border-border-strong")}>
              Бүгд
            </Link>
            <Link href={href(0, { missing: true })} className={cn("rounded-full border px-3 py-1.5", missing ? "border-foreground bg-foreground text-background" : "border-border-strong")}>
              Өртөггүй
            </Link>
          </nav>
        </div>
      </div>

      {r.error ? <p className="rounded border border-danger p-4 text-danger">{r.error}</p> : null}

      <DesktopTable>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-4 py-3 font-semibold">Бараа</th>
              <th className="px-4 py-3 font-semibold">SKU</th>
              <th className="px-4 py-3 text-right font-semibold">Зарах үнэ</th>
              <th className="px-4 py-3 font-semibold">Өртөг (₮)</th>
              <th className="px-4 py-3 text-right font-semibold">Нийт ашиг</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {r.data.map((v) => {
              const margin = v.costPrice !== null ? v.price - v.costPrice : null;
              const pct = margin !== null && v.price > 0 ? Math.round((margin / v.price) * 100) : null;
              return (
                <tr key={v.variantId} className="hover:bg-muted/50">
                  <td className="px-4 py-2">
                    <Link href={`/admin/products/${v.productId}`} className="font-semibold hover:underline">
                      {v.productName}
                    </Link>
                    {v.label ? <span className="text-muted-foreground"> · {v.label}</span> : null}
                    {!v.isActive ? (
                      <Badge tone="neutral" className="ml-2">
                        Идэвхгүй
                      </Badge>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">{v.sku}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatMNT(v.price)}</td>
                  <td className="px-4 py-1">
                    <UnitCostInput key={`${v.variantId}-${v.costPrice ?? ""}`} variantId={v.variantId} value={v.costPrice} label={`${v.productName} ${v.label}`.trim()} />
                  </td>
                  <td className={cn("whitespace-nowrap px-4 py-2 text-right tabular-nums", margin !== null && margin < 0 && "text-danger")}>
                    {margin !== null ? (
                      <>
                        {formatMNT(margin)} <span className="text-xs text-muted-foreground">· {pct}%</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </DesktopTable>
      <MobileCards label="Барааны өртөг">
        {r.data.map((v) => {
          const margin = v.costPrice !== null ? v.price - v.costPrice : null;
          const pct = margin !== null && v.price > 0 ? Math.round((margin / v.price) * 100) : null;
          return (
            <MobileCard key={v.variantId}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/admin/products/${v.productId}`} className="font-semibold">{v.productName}</Link>
                  <p className="text-xs text-muted-foreground">
                    {v.label ? `${v.label} · ` : ""}
                    <span className="font-mono">{v.sku}</span>
                  </p>
                </div>
                {!v.isActive ? <Badge tone="neutral" className="shrink-0">Идэвхгүй</Badge> : null}
              </div>
              <CardStats
                items={[
                  { label: "Зарах үнэ", value: formatMNT(v.price) },
                  {
                    label: "Нийт ашиг",
                    value:
                      margin !== null ? (
                        <span className={cn(margin < 0 && "text-danger")}>
                          {formatMNT(margin)} <span className="text-xs text-muted-foreground">· {pct}%</span>
                        </span>
                      ) : (
                        "—"
                      ),
                  },
                ]}
              />
              <UnitCostInput key={`${v.variantId}-${v.costPrice ?? ""}`} variantId={v.variantId} value={v.costPrice} label={`${v.productName} ${v.label}`.trim()} />
            </MobileCard>
          );
        })}
      </MobileCards>
      {!r.data.length && !r.error ? <ListEmpty>Бараа олдсонгүй</ListEmpty> : null}
      <Pager page={page} perPage={UNIT_COSTS_PER_PAGE} total={r.total} href={(p) => href(p)} />
    </div>
  );
}
