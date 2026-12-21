import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import { isOneOf, RETURN_STATUS_LABEL, RETURN_STATUS_TONE, RETURN_STATUSES, type ReturnStatus } from "@/features/admin/moderation/labels";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import { cn } from "@/lib/utils";

export const metadata = { title: "Буцаалт" };

type OrderEmbed = { number: string; customer_name: string; phone: string } | null;

export default async function AdminReturnsPage({ searchParams }: PageProps<"/admin/returns">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const status = isOneOf(RETURN_STATUSES, sp.status) ? sp.status : undefined;
  const supabase = await createClient();
  let q = supabase
    .from("return_requests")
    .select("id, order_id, item_ids, reason, status, created_at, orders(number, customer_name, phone)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (status) q = q.eq("status", status);
  const [{ data, error }, { count: pendingCount }] = await Promise.all([
    q,
    supabase.from("return_requests").select("id", { count: "exact", head: true }).eq("status", "requested"),
  ]);
  if (error) console.error(error);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">Буцаалт</h1>
        {pendingCount ? <Badge tone="warning">{pendingCount} хүлээгдэж буй</Badge> : null}
      </div>
      <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap" aria-label="Төлөв">
        {([undefined, ...RETURN_STATUSES] as (ReturnStatus | undefined)[]).map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/admin/returns?status=${s}` : "/admin/returns"}
            className={cn("shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm", status === s ? "border-foreground bg-foreground text-background" : "border-border-strong")}
          >
            {s ? RETURN_STATUS_LABEL[s] : "Бүгд"}
          </Link>
        ))}
      </nav>
      <DesktopTable>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>{["Огноо", "Захиалга", "Харилцагч", "Бараа", "Шалтгаан", "Төлөв"].map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y">
            {(data ?? []).map((r) => {
              const o = r.orders as unknown as OrderEmbed;
              const st = r.status as ReturnStatus;
              return (
                <tr key={r.id} className="hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link href={`/admin/returns/${r.id}`} className="font-semibold underline-offset-4 hover:underline">{formatDateTime(r.created_at)}</Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {o ? <Link href={`/admin/orders/${r.order_id}`} className="underline-offset-4 hover:underline">{o.number}</Link> : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{o ? <>{o.customer_name} <span className="text-muted-foreground">· {o.phone}</span></> : "—"}</td>
                  <td className="px-4 py-3">{(r.item_ids as string[]).length} бараа</td>
                  <td className="max-w-xs truncate px-4 py-3" title={r.reason}>{r.reason}</td>
                  <td className="px-4 py-3"><Badge tone={RETURN_STATUS_TONE[st]}>{RETURN_STATUS_LABEL[st]}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </DesktopTable>
      <MobileCards label="Буцаалтын хүсэлтүүд">
        {(data ?? []).map((r) => {
          const o = r.orders as unknown as OrderEmbed;
          const st = r.status as ReturnStatus;
          return (
            <MobileCard key={r.id}>
              <Link href={`/admin/returns/${r.id}`} className="flex flex-col gap-2">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-mono font-semibold">{o?.number ?? "—"}</span>
                  <Badge tone={RETURN_STATUS_TONE[st]}>{RETURN_STATUS_LABEL[st]}</Badge>
                </span>
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate">{o?.customer_name ?? "—"}</span>
                    <span className="block text-xs text-muted-foreground">{o?.phone}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    {formatDateTime(r.created_at)}
                    <span className="block">{(r.item_ids as string[]).length} бараа</span>
                  </span>
                </span>
                <span className="line-clamp-2 text-muted-foreground">{r.reason}</span>
              </Link>
            </MobileCard>
          );
        })}
      </MobileCards>
      {!data?.length ? <ListEmpty>Буцаалтын хүсэлт алга</ListEmpty> : null}
    </div>
  );
}
