import { Cog } from "lucide-react";
import Link from "next/link";
import { CncTable } from "@/features/admin/cnc/cnc-table";
import { CNC_INITIAL_SORT, PAGE_SIZE, cncCounts, listCncRequests, parseCncFilters } from "@/features/admin/cnc/queries";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SearchField } from "@/features/admin/ui/search-field";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import type { CncStatus } from "@/types/domain";

export const metadata = { title: "CNC хүсэлт" };

export default async function AdminCncPage({ searchParams }: PageProps<"/admin/cnc">) {
  await requireRole(["operator", "super_admin"]);
  const f = parseCncFilters(await searchParams);
  const [{ rows, total, error }, counts] = await Promise.all([listCncRequests(f), cncCounts()]);

  const isInitial = f.sort === CNC_INITIAL_SORT.id && f.dir === CNC_INITIAL_SORT.dir;
  const href = makeHref("/admin/cnc", { status: f.status, q: f.q, sort: isInitial ? "" : f.sort, dir: isInitial ? "" : f.dir });
  const hasFilter = !!f.status || !!f.q;
  leaveEmptyPage(f.page - 1, rows, error, href());

  return (
    <div className="space-y-6">
      <PageHeader title="CNC хүсэлт" count={total} />

      <FilterPanel>
        <FilterSegment label="Төлвөөр шүүх">
          <FilterChip variant="segment" label="Бүгд" href={href({ status: "" })} active={!f.status} />
          {(Object.keys(CNC_STATUS_LABEL) as CncStatus[]).map((s) => (
            <FilterChip key={s} variant="segment" label={CNC_STATUS_LABEL[s]} count={counts[s] || undefined} href={href({ status: s })} active={f.status === s} />
          ))}
        </FilterSegment>
        <SearchField label="Хайлт: дугаар, нэр, утас" placeholder="Дугаар / нэр / утас" button />
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Хүсэлтүүдийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Cog}
          title={hasFilter ? "Энэ шүүлтэд тохирох хүсэлт алга" : "CNC хүсэлт алга"}
          description={hasFilter ? "Шүүлтүүрээ өөрчилж эсвэл цэвэрлээд дахин үзнэ үү." : "Харилцагч зураг, хэмжээгээ илгээмэгц энд харагдана."}
          action={
            hasFilter ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/cnc">Бүх хүсэлт харах</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <CncTable rows={rows} sorting={{ id: f.sort, dir: f.dir }} initial={CNC_INITIAL_SORT} />
          <Pager page={f.page - 1} perPage={PAGE_SIZE} total={total} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
