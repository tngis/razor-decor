"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/features/orders/status";
import { formatDateTime, formatMNT } from "@/lib/format";
import type { OrderStatus } from "@/types/domain";

export type AdminOrderRow = {
  id: string;
  number: string;
  customerName: string;
  phone: string;
  total: number;
  status: OrderStatus;
  deliveryMethod: string;
  createdAt: string;
  guest: boolean;
};

const col = createColumnHelper<AdminOrderRow>();
const columns = [
  col.accessor("number", {
    header: "Дугаар",
    cell: (c) => (
      <Link href={`/admin/orders/${c.row.original.id}`} className="font-semibold underline-offset-4 hover:underline">
        {c.getValue()}
      </Link>
    ),
  }),
  col.accessor("createdAt", { header: "Огноо", cell: (c) => formatDateTime(c.getValue()) }),
  col.accessor("customerName", {
    header: "Харилцагч",
    cell: (c) => (
      <span>
        {c.getValue()} <span className="text-muted-foreground">· {c.row.original.phone}</span>
        {c.row.original.guest ? <span className="ml-1 text-xs text-muted-foreground">(guest)</span> : null}
      </span>
    ),
  }),
  col.accessor("total", { header: "Дүн", cell: (c) => formatMNT(c.getValue()) }),
  col.accessor("status", { header: "Төлөв", cell: (c) => <Badge tone={ORDER_STATUS_TONE[c.getValue()]}>{ORDER_STATUS_LABEL[c.getValue()]}</Badge> }),
];

export function OrdersTable({ rows }: { rows: AdminOrderRow[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const [filter, setFilter] = useState("");
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8 returns unstable functions
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="flex flex-col gap-4">
      <Input placeholder="Дугаар, нэр, утсаар хайх" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-sm" aria-label="Захиалга хайх" />
      <div className="overflow-x-auto rounded border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="whitespace-nowrap px-4 py-3 font-semibold">
                    <button type="button" onClick={h.column.getToggleSortingHandler()} className="flex items-center gap-1">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {{ asc: "↑", desc: "↓" }[h.column.getIsSorted() as string] ?? null}
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y">
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id} className="hover:bg-muted/50">
                {r.getVisibleCells().map((c) => (
                  <td key={c.id} className="whitespace-nowrap px-4 py-3">
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!table.getRowModel().rows.length ? <p className="p-6 text-center text-muted-foreground">Захиалга алга</p> : null}
      </div>
    </div>
  );
}
