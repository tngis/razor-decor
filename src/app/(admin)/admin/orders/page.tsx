import { ShoppingCart, X } from "lucide-react";
import Link from "next/link";
import { OrdersTable } from "@/features/admin/orders/orders-table";
import {
  ADMIN_ORDER_TABS,
  DATE_PRESETS,
  PAGE_SIZE,
  adminOrderCounts,
  defaultSort,
  listAdminOrders,
  parseAdminOrderFilters,
} from "@/features/admin/orders/queries";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { DateRangeFilter } from "@/features/admin/ui/date-range-filter";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SearchField } from "@/features/admin/ui/search-field";
import { formatDayChip } from "@/lib/delivery";

export const metadata = { title: "Захиалга" };

const dayLabel = (day: string) => (day === "pickup" ? "Очиж авах" : formatDayChip(day));

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const f = parseAdminOrderFilters(await searchParams);
  const [{ rows, total, error }, counts] = await Promise.all([listAdminOrders(f), adminOrderCounts()]);

  const initial = defaultSort(f.tab);
  const isInitial = f.sort === initial.id && f.dir === initial.dir;
  const filters = {
    status: f.tab === "all" ? "" : f.tab,
    q: f.q,
    deliver: f.deliver,
    sort: isInitial ? "" : f.sort,
    dir: isInitial ? "" : f.dir,
  };
  // Every filter is in the URL, and changing one keeps the others.
  const href = makeHref("/admin/orders", { ...filters, range: f.range, from: f.from, to: f.to });
  const hasFilter = f.tab !== "all" || f.q || f.range || f.from || f.to || f.deliver;
  leaveEmptyPage(f.page - 1, rows, error, href());

  return (
    <div className="space-y-6">
      <PageHeader title="Захиалга" count={total} />

      <FilterPanel>
        <FilterSegment label="Төлвөөр шүүх">
          {ADMIN_ORDER_TABS.map((t) => (
            <FilterChip
              key={t.key}
              variant="segment"
              label={t.label}
              count={(t.key === "paid" ? counts.toPrepare : t.key === "pending_payment" ? counts.awaiting : 0) || undefined}
              // Another status starts with its own order and all days.
              href={href({ status: t.key === "all" ? "" : t.key, deliver: "", sort: "", dir: "" })}
              active={f.tab === t.key}
            />
          ))}
        </FilterSegment>

        {f.tab === "paid" && counts.prepDays.length > 0 ? (
          <div className="no-scrollbar relative -mx-3 flex items-center gap-2 overflow-x-auto px-3 md:mx-0 md:flex-wrap md:px-0">
            <span className="shrink-0 text-xs text-muted-foreground">Хүргэх өдөр</span>
            <FilterChip label="Бүх өдөр" href={href({ deliver: "" })} active={!f.deliver} />
            {counts.prepDays.map(([day, n]) => (
              <FilterChip key={day} label={`${dayLabel(day)} (${n})`} href={href({ deliver: day })} active={f.deliver === day} />
            ))}
          </div>
        ) : f.deliver ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Хүргэх өдөр</span>
            <Link
              href={href({ deliver: "" })}
              aria-label={`Хүргэх өдрийн шүүлтийг арилгах: ${dayLabel(f.deliver)}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-cta px-3 font-medium text-cta-foreground md:min-h-8"
            >
              {dayLabel(f.deliver)}
              <X className="size-3.5" aria-hidden />
            </Link>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <SearchField label="Хайлт: дугаар, нэр, утас" placeholder="Дугаар / нэр / утас" button />
          <DateRangeFilter
            tone="soft"
            className="no-scrollbar relative -mx-3 w-[calc(100%+1.5rem)] flex-nowrap overflow-x-auto px-3 md:mx-0 md:w-auto md:flex-wrap md:px-0"
            basePath="/admin/orders"
            params={filters}
            param="range"
            presets={[{ key: "", label: "Бүх хугацаа" }, ...DATE_PRESETS]}
            active={f.range}
            from={f.from}
            to={f.to}
          />
        </div>
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Захиалгуудыг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title={hasFilter ? "Энэ шүүлтэд тохирох захиалга алга" : "Захиалга алга"}
          description={hasFilter ? "Шүүлтүүрээ өөрчилж эсвэл цэвэрлээд дахин үзнэ үү." : "Худалдан авагч эхний захиалгаа өгмөгц энд харагдана."}
          action={
            hasFilter ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/orders">Бүх захиалга харах</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <OrdersTable rows={rows} sorting={{ id: f.sort, dir: f.dir }} initial={initial} />
          <Pager page={f.page - 1} perPage={PAGE_SIZE} total={total} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
