import { Undo2 } from "lucide-react";
import Link from "next/link";
import { firstParam } from "@/features/admin/finance/range";
import { RETURN_STATUS_LABEL, RETURN_STATUSES, isOneOf, type ReturnStatus } from "@/features/admin/moderation/labels";
import { ReturnsTable, type ReturnRow } from "@/features/admin/moderation/returns-table";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Буцаалт" };

const PER_PAGE = 50;

type OrderEmbed = { number: string; customer_name: string; phone: string } | null;

export default async function AdminReturnsPage({ searchParams }: PageProps<"/admin/returns">) {
  await requireRole(["operator", "super_admin"]);
  const params = await searchParams;
  const status = isOneOf(RETURN_STATUSES, params.status) ? params.status : undefined;
  const page = Math.max(0, (Number.parseInt(firstParam(params.page) ?? "", 10) || 1) - 1);

  const db = await createClient();
  let query = db
    .from("return_requests")
    .select("id, order_id, item_ids, reason, status, created_at, orders(number, customer_name, phone)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1);
  if (status) query = query.eq("status", status);
  const [{ data, count, error }, { count: waiting }] = await Promise.all([
    query,
    db.from("return_requests").select("id", { count: "exact", head: true }).eq("status", "requested"),
  ]);
  if (error) console.error("AdminReturnsPage", error);

  const rows: ReturnRow[] = (data ?? []).map((r) => {
    const order = r.orders as unknown as OrderEmbed;
    return {
      id: r.id,
      orderId: r.order_id,
      orderNumber: order?.number ?? null,
      customerName: order?.customer_name ?? null,
      phone: order?.phone ?? null,
      itemCount: ((r.item_ids as string[] | null) ?? []).length,
      reason: r.reason,
      status: r.status as ReturnStatus,
      createdAt: r.created_at,
    };
  });
  const href = makeHref("/admin/returns", { status });
  leaveEmptyPage(page, rows, error, href());

  return (
    <div className="space-y-6">
      <PageHeader title="Буцаалт" count={count ?? undefined} description="Харилцагчийн буцаалтын хүсэлтийг шалгаж зөвшөөрөх эсвэл татгалзах." />

      <FilterPanel>
        <FilterSegment label="Төлвөөр шүүх">
          <FilterChip variant="segment" label="Бүгд" href={href({ status: "" })} active={!status} />
          {RETURN_STATUSES.map((s) => (
            <FilterChip key={s} variant="segment" label={RETURN_STATUS_LABEL[s]} count={(s === "requested" && waiting) || undefined} href={href({ status: s })} active={status === s} />
          ))}
        </FilterSegment>
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Хүсэлтүүдийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Undo2}
          title={status ? "Ийм төлөвтэй хүсэлт алга" : "Буцаалтын хүсэлт алга"}
          description={status ? "Өөр төлөв сонгоод үзнэ үү." : "Харилцагч захиалгынхаа хуудаснаас буцаалт хүсмэгц энд харагдана."}
          action={
            status ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/returns">Бүх хүсэлт харах</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ReturnsTable rows={rows} />
          <Pager page={page} perPage={PER_PAGE} total={count ?? 0} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
