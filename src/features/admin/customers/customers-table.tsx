"use client";

import Link from "next/link";
import { ShieldUser } from "lucide-react";
import { Badge } from "@/features/admin/ui/badge";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { IconFilter, useUrlFilter } from "@/features/admin/ui/icon-filter";
import { SearchField } from "@/features/admin/ui/search-field";
import { formatDate, formatMNT } from "@/lib/format";
import { CUSTOMER_SORTS, ROLE_LABEL, ROLES, formatPoints, type CustomerSort } from "./labels";
import type { CustomerListRow } from "./queries";

const href = (c: CustomerListRow) => `/admin/customers/${c.id}`;

const orders = (c: CustomerListRow) => (
  <>
    {c.orderCount}
    {c.orderCount !== c.paidOrderCount ? <span className="text-muted-foreground"> ({c.paidOrderCount} төлсөн)</span> : null}
  </>
);

// The ids of the sortable columns are the sorts admin_customers() knows.
const columns: (Column<CustomerListRow> & { id: CustomerSort | "name" | "phone" | "role" })[] = [
  {
    id: "name",
    header: "Нэр",
    className: "min-w-40",
    cell: (c) => (
      <>
        <Link href={href(c)} className="font-medium underline-offset-4 hover:underline">
          {c.fullName || "Нэргүй"}
        </Link>
        {c.email ? <span className="block text-xs text-muted-foreground">{c.email}</span> : null}
      </>
    ),
  },
  { id: "phone", header: "Утас", className: "tabular-nums text-muted-foreground", cell: (c) => c.phone ?? "—" },
  { id: "role", header: "Эрх", cell: (c) => <Badge className="whitespace-nowrap">{ROLE_LABEL[c.role]}</Badge> },
  { id: "orders", header: "Захиалга", align: "right", sort: true, oneWay: true, className: "whitespace-nowrap", cell: orders },
  { id: "spend", header: "Худалдан авалт", align: "right", sort: true, oneWay: true, className: "whitespace-nowrap font-medium", cell: (c) => formatMNT(c.paidTotal) },
  { id: "points", header: "Оноо", align: "right", sort: true, oneWay: true, cell: (c) => formatPoints(c.pointsBalance) },
  {
    id: "last_order",
    header: "Сүүлийн захиалга",
    sort: true,
    first: "desc",
    oneWay: true,
    className: "whitespace-nowrap tabular-nums text-muted-foreground",
    cell: (c) => (c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"),
  },
  { id: "recent", header: "Бүртгүүлсэн", className: "whitespace-nowrap tabular-nums text-muted-foreground", cell: (c) => formatDate(c.createdAt) },
];

export function CustomersTable({ rows, sort }: { rows: CustomerListRow[]; sort: CustomerSort }) {
  const { set, pending } = useUrlFilter();
  return (
    <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
      <DataTable
        columns={columns}
        rows={rows}
        label="Харилцагчийн жагсаалт"
        rowHref={href}
        sorting={sort === "recent" ? null : { id: sort, dir: "desc" }}
        onSortingChange={(next) => set({ sort: next?.id ?? "" })}
        resetLabel={CUSTOMER_SORTS.recent}
        renderCard={(c) => (
          <Link href={href(c)} className="block space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{c.fullName || "Нэргүй"}</span>
              {c.role === "customer" ? <span className="shrink-0 font-medium tabular-nums">{formatMNT(c.paidTotal)}</span> : <Badge className="shrink-0">{ROLE_LABEL[c.role]}</Badge>}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums text-muted-foreground">
              <span>{c.phone ?? "Утас алга"}</span>
              <span>{c.orderCount !== c.paidOrderCount ? `${c.orderCount} захиалга (${c.paidOrderCount} төлсөн)` : `${c.orderCount} захиалга`}</span>
              <span>{formatPoints(c.pointsBalance)} оноо</span>
              {c.lastOrderAt ? <span>Сүүлд {formatDate(c.lastOrderAt)}</span> : null}
            </div>
          </Link>
        )}
      />
    </div>
  );
}

/** The search and the role filter in the page's title row. */
export function CustomersToolbar() {
  const { params, set } = useUrlFilter();
  return (
    <div className="flex w-full items-center gap-2 md:w-auto">
      <IconFilter
        icon={<ShieldUser aria-hidden />}
        label="Эрх"
        value={params.get("role") ?? ""}
        onSelect={(role) => set({ role })}
        options={[{ value: "", label: "Бүх эрх" }, ...ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))]}
      />
      <SearchField label="Харилцагчийг утас, нэр, имэйлээр хайх" placeholder="Утас, нэр, имэйлээр хайх…" className="md:w-72" />
    </div>
  );
}
