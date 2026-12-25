"use client";

import { FileText, Pencil, Repeat, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { useDrawer } from "@/features/admin/ui/form-parts";
import { offline } from "@/features/admin/ui/offline";
import { formatDateTime, formatMNT } from "@/lib/format";
import { deleteCost } from "./actions";
import { CostDrawer, type CostCategoryOption } from "./cost-form";
import type { CostRow } from "./queries";
import { PAYMENT_METHOD_LABEL } from "./schemas";

const day = (d: string) => d.replaceAll("-", ".");
const method = (c: CostRow) => PAYMENT_METHOD_LABEL[c.paymentMethod] ?? c.paymentMethod;

export function CostsTable({ rows, categories, today }: { rows: CostRow[]; categories: CostCategoryOption[]; today: string }) {
  const router = useRouter();
  const drawer = useDrawer<CostRow>();
  const [confirm, confirmDialog] = useConfirm();
  const [removing, startRemoving] = useTransition();

  async function remove(c: CostRow) {
    const ok = await confirm({
      title: "Энэ зардлыг устгах уу?",
      description: `${c.categoryName}, ${formatMNT(c.amount)}, ${day(c.date)}.${c.receiptPath ? " Хавсаргасан баримт нь мөн устна." : ""}`,
      confirmLabel: "Устгах",
      destructive: true,
    });
    if (!ok) return;
    startRemoving(async () => {
      const r = await deleteCost(c.id).catch(offline);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Зардал устгагдлаа.");
      router.refresh();
    });
  }

  const category = (c: CostRow) => (
    <span className="inline-flex items-center gap-1.5 font-medium">
      {c.categoryName}
      {c.isRecurring ? <Repeat className="size-3.5 shrink-0 text-muted-foreground" aria-label="Сар бүр давтагддаг" /> : null}
    </span>
  );
  const receipt = (c: CostRow) =>
    c.receiptPath ? (
      <a href={`/api/admin/costs/receipt/${c.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 underline-offset-4 hover:underline">
        <FileText className="size-4" aria-hidden /> Баримт
      </a>
    ) : null;
  const buttons = (c: CostRow) => (
    <span className="flex justify-end">
      <Button variant="ghost" size="icon" className="size-9 max-md:size-11" aria-label={`${c.categoryName}, ${formatMNT(c.amount)}: засах`} onClick={() => drawer.show(c)}>
        <Pencil aria-hidden />
      </Button>
      <Button variant="ghost" size="icon" className="size-9 hover:text-danger max-md:size-11" aria-label={`${c.categoryName}, ${formatMNT(c.amount)}: устгах`} disabled={removing} onClick={() => void remove(c)}>
        <Trash2 aria-hidden />
      </Button>
    </span>
  );

  const columns: Column<CostRow>[] = [
    { id: "date", header: "Огноо", sort: (c) => c.date, first: "desc", className: "whitespace-nowrap text-muted-foreground", cell: (c) => day(c.date) },
    { id: "category", header: "Ангилал", sort: (c) => c.categoryName, cell: category },
    {
      id: "description",
      header: "Тайлбар",
      className: "max-w-xs",
      cell: (c) => (
        <>
          <span className="line-clamp-2">{c.description ?? "—"}</span>
          <span className="text-xs text-muted-foreground">Бүртгэсэн: {[c.createdByName, formatDateTime(c.createdAt)].filter(Boolean).join(", ")}</span>
        </>
      ),
    },
    { id: "vendor", header: "Хэнд", sort: (c) => c.vendor, cell: (c) => c.vendor ?? "—" },
    { id: "method", header: "Төлбөр", className: "text-muted-foreground", cell: method },
    { id: "amount", header: "Дүн", sort: (c) => c.amount, align: "right", className: "whitespace-nowrap font-medium", cell: (c) => formatMNT(c.amount) },
    { id: "receipt", header: "Баримт", className: "whitespace-nowrap py-1.5", cell: (c) => receipt(c) ?? <span className="text-muted-foreground">—</span> },
    { id: "actions", header: "", className: "py-1.5", cell: buttons },
  ];

  return (
    <div>
      {confirmDialog}
      <DataTable
        label="Зардлын бичилтүүд"
        columns={columns}
        rows={rows}
        limit={50}
        dense
        renderCard={(c) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {category(c)}
                <p className="text-xs text-muted-foreground">{[day(c.date), method(c), c.vendor].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="shrink-0 font-medium tabular-nums">{formatMNT(c.amount)}</span>
            </div>
            {c.description ? <p className="line-clamp-3 text-muted-foreground">{c.description}</p> : null}
            <div className="-mb-2 -mr-2 flex items-center justify-between gap-3">
              {receipt(c) ?? <span className="text-xs text-muted-foreground">Баримтгүй</span>}
              {buttons(c)}
            </div>
          </div>
        )}
      />
      {drawer.key ? <CostDrawer key={drawer.key} open={drawer.open} cost={drawer.item} categories={categories} today={today} onClose={drawer.hide} /> : null}
    </div>
  );
}
