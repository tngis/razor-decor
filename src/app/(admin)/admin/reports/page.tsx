import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { ReportKey } from "@/features/admin/finance/report-csv";
import { getCncFunnel, getSalesByCategory, getSalesByDay, getSalesByVariant, getTopCustomers } from "@/features/admin/finance/queries";
import { RangePicker } from "@/features/admin/finance/range-picker";
import { rangeQuery, resolveRange } from "@/features/admin/finance/range";
import { CNC_FLOW, CNC_STATUS_LABEL } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Тайлан" };

const TABLE_ROWS = 100;

function Section({
  title,
  report,
  query,
  error,
  note,
  children,
}: {
  title: string;
  report: ReportKey;
  query: string;
  error?: string | null;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        </div>
        <a href={`/api/admin/reports/${report}?${query}`} className={buttonVariants({ variant: "outline", size: "sm" })} download>
          <Download aria-hidden="true" /> CSV татах
        </a>
      </div>
      {error ? <p className="rounded border border-danger p-4 text-danger">{error}</p> : <div className="overflow-x-auto rounded border">{children}</div>}
    </section>
  );
}

function Table({ head, rows, empty = "Мэдээлэл алга" }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  return (
    <>
      <table className="w-full text-sm">
        <thead className="bg-muted text-left">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-muted/50">
              {r.map((c, j) => <td key={j} className="whitespace-nowrap px-4 py-3">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length ? <p className="p-6 text-center text-muted-foreground">{empty}</p> : null}
    </>
  );
}

function Share({ value, max }: { value: number; max: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 rounded bg-muted" aria-hidden="true">
        <div className="h-2 rounded bg-foreground/80" style={{ width: `${max > 0 ? Math.round((value / max) * 100) : 0}%` }} />
      </div>
      <span>{formatMNT(value)}</span>
    </div>
  );
}

export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireRole(["operator", "super_admin"]);
  const range = resolveRange(await searchParams);
  const query = rangeQuery(range);
  const supabase = await createClient();
  const [variants, categories, days, customers, cnc] = await Promise.all([
    getSalesByVariant(supabase, range),
    getSalesByCategory(supabase, range),
    getSalesByDay(supabase, range),
    getTopCustomers(supabase, range, 50),
    getCncFunnel(supabase, range),
  ]);

  const maxVariant = Math.max(0, ...(variants.data ?? []).map((r) => r.revenue));
  const maxCategory = Math.max(0, ...(categories.data ?? []).map((r) => r.revenue));
  const cncRows = (cnc.data ?? []).slice().sort((a, b) => {
    const ia = CNC_FLOW.indexOf(a.status);
    const ib = CNC_FLOW.indexOf(b.status);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const cncTotal = cncRows.find((r) => r.status === "received")?.reached ?? 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-bold">Тайлан</h1>
        <span className="text-sm text-muted-foreground">
          {range.from.replaceAll("-", ".")} – {range.to.replaceAll("-", ".")} · Төлөгдсөн захиалга (paid_at)
        </span>
      </div>
      <RangePicker basePath="/admin/reports" range={range} />

      <Section
        title="Бараа / хувилбараар"
        report="variants"
        query={query}
        error={variants.error}
        note={(variants.data?.length ?? 0) > TABLE_ROWS ? `Эхний ${TABLE_ROWS}-г харуулж байна, бүгдийг CSV-ээр татна уу.` : undefined}
      >
        <Table
          head={["Бараа", "Хувилбар", "SKU", "Ширхэг", "Борлуулалт", "Захиалга"]}
          rows={(variants.data ?? []).slice(0, TABLE_ROWS).map((r) => [
            <span key="n" className="font-semibold">{r.productName}</span>,
            r.variantLabel ?? "—",
            <span key="s" className="font-mono text-xs">{r.sku ?? "—"}</span>,
            r.qty,
            <Share key="v" value={r.revenue} max={maxVariant} />,
            r.orderCount,
          ])}
        />
      </Section>

      <Section title="Ангиллаар" report="categories" query={query} error={categories.error}>
        <Table
          head={["Ангилал", "Ширхэг", "Борлуулалт", "Захиалга"]}
          rows={(categories.data ?? []).map((r) => [
            <span key="n" className="font-semibold">{r.categoryName}</span>,
            r.qty,
            <Share key="v" value={r.revenue} max={maxCategory} />,
            r.orderCount,
          ])}
        />
      </Section>

      <Section title="Өдрөөр" report="days" query={query} error={days.error} note="Улаанбаатарын цагаар, өдөр бүр">
        <div className="max-h-[480px] overflow-auto">
          <Table
            head={["Өдөр", "Захиалга", "Ширхэг", "Барааны дүн", "Хүргэлт", "Оноо", "Цэвэр", "CNC"]}
            rows={(days.data ?? []).slice().reverse().map((r) => [
              r.day.replaceAll("-", "."),
              r.orderCount,
              r.itemsQty,
              formatMNT(r.grossSales),
              formatMNT(r.deliveryFees),
              formatMNT(r.pointsDiscounts),
              <span key="n" className="font-semibold">{formatMNT(r.netSales)}</span>,
              formatMNT(r.cncRevenue),
            ])}
          />
        </div>
      </Section>

      <Section title="Шилдэг харилцагчид" report="customers" query={query} error={customers.error} note="Утасны дугаараар нэгтгэсэн (зочин захиалга орсон). Эхний 50.">
        <Table
          head={["#", "Нэр", "Утас", "Төрөл", "Захиалга", "Нийт", "Сүүлд"]}
          rows={(customers.data ?? []).map((r, i) => [
            i + 1,
            <span key="n" className="font-semibold">{r.customerName}</span>,
            r.phone,
            r.userId ? "Бүртгэлтэй" : "Зочин",
            r.orderCount,
            formatMNT(r.total),
            r.lastOrderAt ? formatDateTime(r.lastOrderAt) : "—",
          ])}
        />
      </Section>

      <Section title="CNC хүсэлтийн шат" report="cnc" query={query} error={cnc.error} note="Энэ хугацаанд ирсэн хүсэлтүүд: тухайн шатанд хүрсэн болон одоо байгаа тоо">
        <Table
          head={["Төлөв", "Хүрсэн", "Хувь", "Одоо энэ төлөвт", "Саналын дүн (одоогийн)"]}
          rows={cncRows.map((r) => [
            <span key="n" className="font-semibold">{CNC_STATUS_LABEL[r.status] ?? r.status}</span>,
            r.reached,
            cncTotal ? `${Math.round((r.reached / cncTotal) * 100)}%` : "—",
            r.current,
            r.quoteTotal ? formatMNT(r.quoteTotal) : "—",
          ])}
        />
      </Section>
    </div>
  );
}
