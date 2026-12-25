"use client";

import Link from "next/link";
import { Badge } from "@/features/admin/ui/badge";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { UnitCostRow } from "./queries";
import { UnitCostInput } from "./unit-cost-input";

type Row = UnitCostRow & { id: string };

function Margin({ row }: { row: Row }) {
  if (row.costPrice === null) return <span className="text-muted-foreground">—</span>;
  const margin = row.price - row.costPrice;
  return (
    <span className={cn("whitespace-nowrap", margin < 0 && "text-danger")}>
      {margin < 0 ? `−${formatMNT(-margin)}` : formatMNT(margin)}
      {row.price > 0 ? <span className="text-xs text-muted-foreground"> · {Math.round((margin / row.price) * 100)}%</span> : null}
    </span>
  );
}

const name = (r: Row) => (
  <span className="flex flex-wrap items-center gap-x-2">
    <Link href={`/admin/products/${r.productId}`} className="font-medium underline-offset-4 hover:underline">
      {r.productName}
    </Link>
    {r.isActive ? null : <Badge>Идэвхгүй</Badge>}
  </span>
);
const field = (r: Row, className?: string) => (
  <UnitCostInput key={r.costPrice ?? ""} variantId={r.variantId} value={r.costPrice} label={[r.productName, r.label].filter(Boolean).join(" ")} className={className} />
);

const columns: Column<Row>[] = [
  { id: "name", header: "Бараа", cell: name },
  { id: "variant", header: "Хувилбар", cell: (r) => r.label || "—" },
  { id: "sku", header: "SKU", className: "whitespace-nowrap font-mono text-xs text-muted-foreground", cell: (r) => r.sku },
  { id: "price", header: "Зарах үнэ", align: "right", className: "whitespace-nowrap", cell: (r) => formatMNT(r.price) },
  { id: "cost", header: "Өртөг", align: "right", className: "w-40 py-1.5", cell: (r) => field(r) },
  { id: "margin", header: "Нэгжийн ашиг", align: "right", cell: (r) => <Margin row={r} /> },
];

export function UnitCostsTable({ rows }: { rows: UnitCostRow[] }) {
  return (
    <DataTable
      label="Барааны өртөг"
      columns={columns}
      rows={rows.map((r) => ({ ...r, id: r.variantId }))}
      renderCard={(r) => (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {name(r)}
              <p className="text-xs text-muted-foreground">{[r.label, r.sku].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="font-medium">{formatMNT(r.price)}</p>
              <p className="text-xs">
                <Margin row={r} />
              </p>
            </div>
          </div>
          {field(r)}
        </div>
      )}
    />
  );
}
