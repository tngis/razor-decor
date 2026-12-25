import { Calculator, Download, Wallet } from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import { CategoryManager } from "@/features/admin/finance/costs/category-manager";
import { NewCostButton } from "@/features/admin/finance/costs/cost-form";
import { CostsTable } from "@/features/admin/finance/costs/costs-table";
import { COSTS_LIMIT, getCostCategories, listCosts } from "@/features/admin/finance/costs/queries";
import { getProfitSummary } from "@/features/admin/finance/queries";
import { RANGE_PRESETS, firstParam, rangeLabel, rangeQuery, resolveRange } from "@/features/admin/finance/range";
import { ShareBar } from "@/features/admin/finance/report-tables";
import { BackLink } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { DateRangeFilter } from "@/features/admin/ui/date-range-filter";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { ScrollRow } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { makeHref } from "@/features/admin/ui/pager";
import { Stat } from "@/features/admin/ui/stat";
import { requireRole } from "@/lib/auth";
import { ubToday } from "@/lib/delivery";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Зардал" };

export default async function AdminCostsPage({ searchParams }: PageProps<"/admin/finance/costs">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const params = await searchParams;
  const range = resolveRange(params, "month");
  const categoryId = z.guid().safeParse(firstParam(params.cat)).data;

  const db = await createClient();
  const [{ data: categories, error: categoriesError }, costs, summary] = await Promise.all([getCostCategories(db), listCosts(db, range, { categoryId }), getProfitSummary(db, range)]);
  const byCategory = summary.data?.costsByCategory ?? [];
  const total = summary.data?.operatingCosts ?? 0;
  /** The figures follow the category that is chosen, as the list does. */
  const spent = categoryId ? (byCategory.find((c) => c.categoryId === categoryId)?.amount ?? 0) : total;
  const money = (v: number) => (summary.data ? formatMNT(v) : "—");
  const largest = Math.max(1, ...byCategory.map((c) => c.amount));
  const recurring = costs.data.filter((c) => c.isRecurring).reduce((sum, c) => sum + c.amount, 0);
  const days = Math.max(1, Math.round((range.end.getTime() - range.start.getTime()) / 86_400_000));
  const error = categoriesError ?? costs.error ?? summary.error;
  const today = ubToday();

  const custom = range.preset === "custom";
  const href = makeHref("/admin/finance/costs", { preset: custom ? "" : range.preset, from: custom ? range.from : "", to: custom ? range.to : "", cat: categoryId });

  return (
    <div className="space-y-6">
      <BackLink href="/admin/finance">Санхүү</BackLink>
      <PageHeader
        title="Зардал"
        count={costs.count}
        description={`${rangeLabel(range)}, ашгийн тооцоонд ордог үйл ажиллагааны зардал`}
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/finance/costs/unit">
                <Calculator aria-hidden /> Барааны өртөг
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <a href={`/api/admin/costs?${rangeQuery(range)}${categoryId ? `&cat=${categoryId}` : ""}`} download>
                <Download aria-hidden /> CSV
              </a>
            </Button>
            {categories.length ? <NewCostButton categories={categories} today={today} /> : null}
          </>
        }
      />

      <FilterPanel>
        <DateRangeFilter
          basePath="/admin/finance/costs"
          param="preset"
          params={{ cat: categoryId }}
          presets={RANGE_PRESETS}
          active={custom ? "" : range.preset}
          from={range.from}
          to={range.to}
        />
        <ScrollRow label="Ангиллаар шүүх" className="-mx-3 px-3 md:mx-0 md:px-0">
          <div className="flex w-max gap-1.5 md:w-auto md:flex-wrap">
            <FilterChip label="Бүх ангилал" href={href({ cat: "" })} active={!categoryId} />
            {categories
              .filter((c) => c.isActive || c.id === categoryId || byCategory.some((b) => b.categoryId === c.id))
              .map((c) => (
                <FilterChip key={c.id} label={c.name} href={href({ cat: c.id })} active={categoryId === c.id} />
              ))}
          </div>
        </ScrollRow>
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          {error}
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat value={money(spent)} label={categoryId ? "Нийт зардал (энэ ангилалд)" : "Нийт зардал"} className="p-4 sm:p-5" />
        <Stat value={money(Math.round(spent / days))} label={categoryId ? "Өдрийн дундаж (энэ ангилалд)" : "Өдрийн дундаж"} className="p-4 sm:p-5" />
        <Stat value={money(byCategory[0]?.amount ?? 0)} label={byCategory[0] ? `Хамгийн их: ${byCategory[0].name}` : "Хамгийн их ангилал"} className="p-4 sm:p-5" />
        <Stat value={formatMNT(recurring)} label={categoryId ? "Сар бүр давтагддаг (энэ ангилалд)" : "Сар бүр давтагддаг"} className="p-4 sm:p-5" />
      </div>

      {byCategory.length ? (
        <Card className="p-5">
          <h2 className="mb-4 font-medium">Ангиллаар</h2>
          <ul className="grid grid-cols-1 gap-x-10 gap-y-1.5 lg:grid-cols-2">
            {byCategory.map((c) => (
              <li key={c.categoryId}>
                <Link
                  href={href({ cat: categoryId === c.categoryId ? "" : c.categoryId })}
                  scroll={false}
                  aria-current={categoryId === c.categoryId ? "true" : undefined}
                  className="-mx-2 block rounded-md px-2 py-1.5 transition-colors hover:bg-muted"
                >
                  <span className="flex justify-between gap-3 text-sm">
                    <span className={cn("min-w-0 truncate", categoryId === c.categoryId && "font-medium")}>{c.name}</span>
                    <span className="shrink-0 tabular-nums">
                      <span className="font-medium">{formatMNT(c.amount)}</span> <span className="text-xs text-muted-foreground">{total ? Math.round((c.amount / total) * 100) : 0}%</span>
                    </span>
                  </span>
                  <ShareBar share={c.amount / largest} className="mt-1.5" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {costs.data.length ? (
        <section className="space-y-3">
          <h2 className="font-medium">
            Бичилтүүд{" "}
            {costs.count > COSTS_LIMIT ? <span className="text-xs font-normal text-muted-foreground">(сүүлийн {COSTS_LIMIT}, бүгдийг CSV-ээр татна)</span> : null}
          </h2>
          <CostsTable rows={costs.data} categories={categories} today={today} />
        </section>
      ) : error ? null : (
        <EmptyState
          icon={Wallet}
          title={categoryId ? "Энэ ангилалд зардал алга" : "Энэ хугацаанд зардал алга"}
          description="Материал, түрээс, цалин зэрэг зардлаа бүртгэвэл бодит ашиг тань Санхүү хэсэгт гарна."
        />
      )}

      {profile.role === "super_admin" && !categoriesError ? (
        <Card className="space-y-3 p-5">
          <h2 className="font-medium">Зардлын ангилал</h2>
          <CategoryManager categories={categories} />
        </Card>
      ) : null}
    </div>
  );
}
