"use client";

import Link from "next/link";
import { CardStats, DataTable, type Column } from "@/features/admin/ui/data-table";
import { formatDateTime, formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TopCustomer, VariantSales } from "./queries";

type VariantRow = VariantSales & { id: string };
type CustomerRow = TopCustomer & { id: string };

/** A thin bar under a figure: its size next to the largest in the list. */
export function ShareBar({ share, className }: { share: number; className?: string }) {
  return (
    <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-secondary", className)}>
      <span className="block h-full rounded-full bg-chart" style={{ width: `${Math.max(share > 0 ? 1 : 0, Math.min(1, share) * 100)}%` }} />
    </span>
  );
}

/** What was sold, down to the variant. */
export function VariantSalesTable({ rows }: { rows: VariantSales[] }) {
  const max = Math.max(0, ...rows.map((r) => r.revenue));
  const name = (r: VariantRow) =>
    r.productId ? (
      <Link href={`/admin/products/${r.productId}`} className="font-medium underline-offset-4 hover:underline">
        {r.productName}
      </Link>
    ) : (
      <span className="font-medium">{r.productName}</span>
    );
  const columns: Column<VariantRow>[] = [
    { id: "name", header: "Бараа", sort: (r) => r.productName, className: "min-w-40", cell: name },
    { id: "variant", header: "Хувилбар", sort: (r) => r.variantLabel, cell: (r) => r.variantLabel ?? "—" },
    { id: "sku", header: "SKU", className: "font-mono text-xs text-muted-foreground max-lg:hidden", cell: (r) => r.sku ?? "—" },
    { id: "qty", header: "Ширхэг", sort: (r) => r.qty, align: "right", cell: (r) => r.qty },
    { id: "orders", header: "Захиалга", sort: (r) => r.orderCount, align: "right", cell: (r) => r.orderCount },
    {
      id: "revenue",
      header: "Борлуулалт",
      sort: (r) => r.revenue,
      align: "right",
      className: "w-44 whitespace-nowrap",
      cell: (r) => (
        <>
          <span className="font-medium">{formatMNT(r.revenue)}</span>
          <ShareBar share={max ? r.revenue / max : 0} className="mt-1.5" />
        </>
      ),
    },
  ];
  return (
    <DataTable
      label="Хувилбар бүрийн борлуулалт"
      columns={columns}
      rows={rows.map((r, i) => ({ ...r, id: r.variantId ?? `${r.productName}-${i}` }))}
      limit={10}
      renderCard={(r) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {name(r)}
              <p className="text-xs text-muted-foreground">{[r.variantLabel, r.sku].filter(Boolean).join(" · ")}</p>
            </div>
            <span className="shrink-0 font-medium tabular-nums">{formatMNT(r.revenue)}</span>
          </div>
          <ShareBar share={max ? r.revenue / max : 0} />
          <p className="text-xs tabular-nums text-muted-foreground">
            {r.qty} ширхэг · {r.orderCount} захиалга
          </p>
        </div>
      )}
    />
  );
}

/** Joined by phone number, so guests count too. */
export function TopCustomersTable({ rows }: { rows: TopCustomer[] }) {
  const name = (r: CustomerRow) =>
    r.userId ? (
      <Link href={`/admin/customers/${r.userId}`} className="font-medium underline-offset-4 hover:underline">
        {r.customerName}
      </Link>
    ) : (
      <span className="font-medium">
        {r.customerName} <span className="text-xs font-normal text-muted-foreground">(зочин)</span>
      </span>
    );
  const columns: Column<CustomerRow>[] = [
    { id: "name", header: "Харилцагч", sort: (r) => r.customerName, cell: name },
    { id: "phone", header: "Утас", className: "whitespace-nowrap text-muted-foreground", cell: (r) => r.phone },
    { id: "last", header: "Сүүлд", sort: (r) => r.lastOrderAt, first: "desc", className: "whitespace-nowrap text-muted-foreground", cell: (r) => (r.lastOrderAt ? formatDateTime(r.lastOrderAt) : "—") },
    { id: "orders", header: "Захиалга", sort: (r) => r.orderCount, align: "right", cell: (r) => r.orderCount },
    { id: "total", header: "Нийт", sort: (r) => r.total, align: "right", className: "whitespace-nowrap font-medium", cell: (r) => formatMNT(r.total) },
  ];
  return (
    <DataTable
      label="Шилдэг харилцагчид"
      columns={columns}
      rows={rows.map((r) => ({ ...r, id: r.phone }))}
      limit={10}
      renderCard={(r) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {name(r)}
              <p className="text-xs text-muted-foreground">{r.phone}</p>
            </div>
            <span className="shrink-0 font-medium tabular-nums">{formatMNT(r.total)}</span>
          </div>
          <CardStats
            items={[
              { label: "Захиалга", value: r.orderCount },
              { label: "Сүүлд", value: r.lastOrderAt ? formatDateTime(r.lastOrderAt) : "—" },
            ]}
          />
        </div>
      )}
    />
  );
}
