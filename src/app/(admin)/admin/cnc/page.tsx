import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import { CNC_STATUS_LABEL } from "@/features/orders/status";
import { formatDateTime, formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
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
      <div className="overflow-x-auto rounded border">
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
        {!data?.length ? <p className="p-6 text-center text-muted-foreground">Хүсэлт алга</p> : null}
      </div>
    </div>
  );
}
