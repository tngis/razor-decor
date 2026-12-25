"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/features/admin/ui/badge";
import { CardStats, DataTable, type Column } from "@/features/admin/ui/data-table";
import { useUrlFilter } from "@/features/admin/ui/icon-filter";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProductThumb } from "./product-thumb";
import type { ProductFilters, ProductListItem } from "./queries";
import { ProductRowActions } from "./row-actions";
import { STOCK_LABEL, STOCK_TONE } from "./stock";

const href = (p: ProductListItem) => `/admin/products/${p.id}`;

const variantCount = (p: ProductListItem) => `${p.variants.length} хувилбар${p.kind === "plate" ? " · захиалгаар" : ""}`;

/** Units already promised to unpaid orders, with a way to see to whom. */
function Reserved({ product: p, children }: { product: ProductListItem; children: React.ReactNode }) {
  return (
    <Link href={`/admin/reservations?product=${p.id}`} className="tabular-nums underline-offset-2 hover:text-foreground hover:underline">
      {children}
    </Link>
  );
}

/** On sale and how it stands, or simply hidden: a hidden product's stock is nobody's worry. */
function StateBadge({ product: p }: { product: ProductListItem }) {
  if (!p.isActive) return <Badge>Нуусан</Badge>;
  if (!p.selling) return <Badge tone="warning">Хувилбаргүй</Badge>;
  return <Badge tone={STOCK_TONE[p.state]}>{STOCK_LABEL[p.state]}</Badge>;
}

const soldOutNote = (p: ProductListItem) => (p.selling > 1 && p.soldOut ? `${p.soldOut}/${p.selling} хувилбар дууссан` : "");

const FeaturedStar = () => <Star className="size-3.5 shrink-0 fill-current" aria-label="Онцлох бараа" />;

const columns: Column<ProductListItem>[] = [
  {
    id: "image",
    header: "Зураг",
    cell: (p) => (
      <Link href={href(p)} tabIndex={-1} aria-hidden>
        <ProductThumb url={p.image} />
      </Link>
    ),
  },
  {
    id: "name",
    header: "Нэр",
    sort: true,
    className: "min-w-48",
    cell: (p) => (
      <>
        <span className="flex items-center gap-1.5">
          <Link href={href(p)} className="font-medium underline-offset-4 hover:underline">
            {p.name}
          </Link>
          {p.isFeatured ? <FeaturedStar /> : null}
        </span>
        <span className="block text-xs text-muted-foreground">{variantCount(p)}</span>
      </>
    ),
  },
  { id: "category", header: "Ангилал", className: "text-muted-foreground", cell: (p) => p.category ?? "—" },
  { id: "price", header: "Эхлэх үнэ", align: "right", sort: true, first: "asc", className: "whitespace-nowrap", cell: (p) => (p.minPrice === null ? "—" : formatMNT(p.minPrice)) },
  {
    id: "stock",
    header: "Боломжит",
    align: "right",
    sort: true,
    first: "asc",
    className: "whitespace-nowrap",
    cell: (p) =>
      p.selling ? (
        <>
          <span className="block font-medium">{p.stock - p.reserved}</span>
          {p.reserved ? (
            <span className="block text-xs text-muted-foreground">
              <Reserved product={p}>+{p.reserved} захиалгад</Reserved>
            </span>
          ) : null}
        </>
      ) : (
        "—"
      ),
  },
  { id: "sold", header: "Зарагдсан", align: "right", sort: true, cell: (p) => p.soldCount },
  {
    id: "state",
    header: "Төлөв",
    cell: (p) => (
      <span className="flex flex-col items-start gap-1 whitespace-nowrap">
        <StateBadge product={p} />
        {p.isActive && soldOutNote(p) ? <span className="text-[11px] text-muted-foreground">{soldOutNote(p)}</span> : null}
      </span>
    ),
  },
  {
    id: "actions",
    header: "",
    cell: (p) => (
      <div className="flex justify-end">
        <ProductRowActions product={p} />
      </div>
    ),
  },
];

export function ProductsTable({ rows, sort, dir }: { rows: ProductListItem[]; sort: ProductFilters["sort"]; dir: ProductFilters["dir"] }) {
  const { set, pending } = useUrlFilter();
  return (
    <div aria-busy={pending} className={cn("transition-opacity", pending && "opacity-60")}>
      <DataTable
        columns={columns}
        rows={rows}
        label="Барааны жагсаалт"
        phoneSort={false}
        sorting={sort ? { id: sort, dir } : null}
        onSortingChange={(next) => set({ sort: next ? (next.dir === "desc" ? `${next.id}-desc` : next.id) : "" })}
        renderCard={(p) => (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Link href={href(p)} tabIndex={-1} aria-hidden>
                <ProductThumb url={p.image} className="size-16" />
              </Link>
              <div className="min-w-0 flex-1">
                {p.category ? <p className="truncate text-[11px] uppercase tracking-[0.15em] text-muted-foreground">{p.category}</p> : null}
                <Link href={href(p)} className="line-clamp-2 font-medium">
                  {p.name}
                  {p.isFeatured ? <>&nbsp;<Star className="inline size-3.5 fill-current align-[-2px]" aria-label="Онцлох бараа" /></> : null}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {variantCount(p)}
                  {p.soldCount ? ` · ${p.soldCount} зарагдсан` : ""}
                  {p.isActive && soldOutNote(p) ? ` · ${soldOutNote(p)}` : ""}
                </p>
              </div>
              <span className="shrink-0">
                <StateBadge product={p} />
              </span>
            </div>
            <CardStats
              items={[
                { label: "Эхлэх үнэ", value: p.minPrice === null ? "—" : formatMNT(p.minPrice) },
                { label: "Боломжит", value: <span className="font-medium">{p.selling ? p.stock - p.reserved : "—"}</span> },
                { label: "Захиалгад", value: p.reserved ? <Reserved product={p}>{p.reserved}</Reserved> : <span className="text-muted-foreground">0</span> },
              ]}
            />
            <ProductRowActions product={p} variant="block" />
          </div>
        )}
      />
    </div>
  );
}
