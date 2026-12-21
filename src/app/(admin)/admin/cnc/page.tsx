import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CardStats, DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import type { CncStatus } from "@/types/domain";

export const metadata = { title: "CNC хүсэлт" };

export default async function AdminCncPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cnc_requests")
    .select("id, number, customer_name, phone, material, quantity, status, quote_amount, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold">CNC хүсэлт</h1>
      <DesktopTable>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>{["Дугаар", "Огноо", "Харилцагч", "Материал", "Санал", "Төлөв"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y">
            {(data ?? []).map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><Link href={`/admin/cnc/${c.id}`} className="font-semibold hover:underline">{c.number}</Link></td>
                <td className="whitespace-nowrap px-4 py-3">{formatDateTime(c.created_at)}</td>
                <td className="px-4 py-3">{c.customer_name} · {c.phone}</td>
                <td className="px-4 py-3">{c.material} × {c.quantity}</td>
                <td className="px-4 py-3">{c.quote_amount ? formatMNT(c.quote_amount) : "—"}</td>
                <td className="px-4 py-3"><Badge>{CNC_STATUS_LABEL[c.status as CncStatus]}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </DesktopTable>
      <MobileCards label="CNC хүсэлтүүд">
        {(data ?? []).map((c) => (
          <MobileCard key={c.id}>
            <Link href={`/admin/cnc/${c.id}`} className="flex flex-col gap-2">
              <span className="flex items-center justify-between gap-3">
                <span className="font-mono font-semibold">{c.number}</span>
                <Badge>{CNC_STATUS_LABEL[c.status as CncStatus]}</Badge>
              </span>
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate">{c.customer_name}</span>
                  <span className="block text-xs text-muted-foreground">{c.phone}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(c.created_at)}</span>
              </span>
              <CardStats
                items={[
                  { label: "Материал", value: `${c.material} × ${c.quantity}` },
                  { label: "Санал", value: c.quote_amount ? formatMNT(c.quote_amount) : "—" },
                ]}
              />
            </Link>
          </MobileCard>
        ))}
      </MobileCards>
      {!data?.length ? <ListEmpty>Хүсэлт алга</ListEmpty> : null}
    </div>
  );
}
