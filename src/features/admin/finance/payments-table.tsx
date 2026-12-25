"use client";

import Link from "next/link";
import { Badge } from "@/features/admin/ui/badge";
import { CopyValue } from "@/features/admin/ui/copy-value";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { formatDateTime, formatMNT } from "@/lib/format";
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, type PaymentStatus } from "./labels";

export type PaymentRow = {
  id: string;
  provider: string;
  invoiceNo: string;
  invoiceId: string | null;
  transactionId: string | null;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
  paidAt: string | null;
  /** The order or the CNC request that was paid for. */
  subject: { label: string; href: string } | null;
};

const status = (p: PaymentRow) => <Badge tone={PAYMENT_STATUS_TONE[p.status]}>{PAYMENT_STATUS_LABEL[p.status] ?? p.status}</Badge>;
const subject = (p: PaymentRow) =>
  p.subject ? (
    <Link href={p.subject.href} className="whitespace-nowrap font-mono underline-offset-4 hover:underline">
      {p.subject.label}
    </Link>
  ) : (
    "—"
  );

/** Long ids are cut short on screen and copied whole. `name` says whose number it is. */
function Code({ value, label, name }: { value: string | null; label: string; name?: string }) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex max-w-52 items-center gap-1.5 font-mono text-xs text-muted-foreground">
      {name ? <span className="shrink-0">{name}</span> : null}
      <span className="truncate" title={value}>
        {value}
      </span>
      <CopyValue value={value} label={label} />
    </span>
  );
}

/** Our own number, and the one the bank or QPay knows it by. */
const invoice = (p: PaymentRow) => (
  <span className="block space-y-1">
    <Code value={p.invoiceNo} label="Нэхэмжлэхийн дугаар" />
    {p.invoiceId ? <Code value={p.invoiceId} label={`${p.provider.toUpperCase()} дугаар`} name={p.provider.toUpperCase()} /> : null}
  </span>
);

const columns: Column<PaymentRow>[] = [
  { id: "created", header: "Огноо", className: "whitespace-nowrap text-muted-foreground", cell: (p) => formatDateTime(p.createdAt) },
  { id: "subject", header: "Захиалга", cell: subject },
  { id: "amount", header: "Дүн", align: "right", className: "whitespace-nowrap font-medium", cell: (p) => formatMNT(p.amount) },
  { id: "status", header: "Төлөв", cell: status },
  { id: "paid", header: "Төлсөн", className: "whitespace-nowrap text-muted-foreground", cell: (p) => (p.paidAt ? formatDateTime(p.paidAt) : "—") },
  { id: "invoice", header: "Нэхэмжлэх", cell: invoice },
  { id: "transaction", header: "Гүйлгээ", cell: (p) => <Code value={p.transactionId} label="Гүйлгээний дугаар" /> },
];

export function PaymentsTable({ rows }: { rows: PaymentRow[] }) {
  return (
    <DataTable
      label="Төлбөрүүд"
      columns={columns}
      rows={rows}
      dense
      renderCard={(p) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {subject(p)}
              <p className="text-xs text-muted-foreground">{formatDateTime(p.createdAt)}</p>
              {p.paidAt ? <p className="text-xs text-muted-foreground">Төлсөн {formatDateTime(p.paidAt)}</p> : null}
            </div>
            <div className="shrink-0 space-y-1 text-right">
              <p className="font-medium tabular-nums">{formatMNT(p.amount)}</p>
              {status(p)}
            </div>
          </div>
          {invoice(p)}
          {p.transactionId ? <Code value={p.transactionId} label="Гүйлгээний дугаар" name="Гүйлгээ" /> : null}
        </div>
      )}
    />
  );
}
