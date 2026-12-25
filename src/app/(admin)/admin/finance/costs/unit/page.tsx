import { Calculator } from "lucide-react";
import Link from "next/link";
import { UNIT_COSTS_PER_PAGE, listUnitCosts } from "@/features/admin/finance/costs/queries";
import { UnitCostsTable } from "@/features/admin/finance/costs/unit-costs-table";
import { firstParam } from "@/features/admin/finance/range";
import { BackLink } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SearchField } from "@/features/admin/ui/search-field";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Барааны өртөг" };

export default async function AdminUnitCostsPage({ searchParams }: PageProps<"/admin/finance/costs/unit">) {
  await requireRole(["operator", "super_admin"]);
  const params = await searchParams;
  const q = (firstParam(params.q) ?? "").trim().slice(0, 60);
  const missing = firstParam(params.missing) === "1";
  const page = Math.max(0, (Number.parseInt(firstParam(params.page) ?? "", 10) || 1) - 1);

  const r = await listUnitCosts(await createClient(), { q, missing, page });
  const href = makeHref("/admin/finance/costs/unit", { q, missing: missing ? "1" : "" });
  leaveEmptyPage(page, r.data, r.error, href());

  return (
    <div className="space-y-6">
      <BackLink href="/admin/finance/costs">Зардал</BackLink>
      <PageHeader
        title="Барааны өртөг"
        tip="Нэг ширхгийг хийхэд орсон материал, зүсэлт, будгийн зардал. Борлуулсан барааны өртөг, ашиг одоогийн энэ дүнгээр бодогдоно. Зөвхөн ажилтнууд харна."
        description={`${r.variants} хувилбараас ${r.costed} нь өртөгтэй. Ашгийн тооцоо эндээс бодогдоно.`}
      />

      <FilterPanel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterSegment label="Өртгөөр шүүх">
            <FilterChip variant="segment" label="Бүгд" count={r.variants || undefined} href={href({ missing: "" })} active={!missing} />
            <FilterChip variant="segment" label="Өртөггүй" count={r.variants - r.costed || undefined} href={href({ missing: "1" })} active={missing} />
          </FilterSegment>
          <SearchField label="Хайлт: бараа, SKU" placeholder="Бараа / SKU" />
        </div>
      </FilterPanel>

      {r.error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          {r.error}
        </Card>
      ) : r.data.length === 0 ? (
        <EmptyState
          icon={Calculator}
          title={missing && !q ? "Бүх хувилбар өртөгтэй байна" : "Тохирох бараа алга"}
          description={missing && !q ? "Шинэ хувилбар нэмэхэд энд гарч ирнэ." : "Нэр, SKU-гээ шалгаад дахин хайна уу."}
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/finance/costs/unit">Бүх барааг харах</Link>
            </Button>
          }
        />
      ) : (
        <>
          <UnitCostsTable rows={r.data} />
          <Pager page={page} perPage={UNIT_COSTS_PER_PAGE} total={r.total} href={(to) => href({ page: to > 0 ? String(to + 1) : "" })} />
        </>
      )}
    </div>
  );
}
