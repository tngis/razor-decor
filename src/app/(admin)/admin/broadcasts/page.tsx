import { Badge } from "@/components/ui/misc";
import { BroadcastComposer } from "@/features/admin/broadcasts/composer";
import { describeSegment, type StoredSegment } from "@/features/admin/broadcasts/segments";
import { smsCost } from "@/features/admin/broadcasts/sms";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatMNT } from "@/lib/format";
import { CardStats, DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Мэдэгдэл / Broadcast" };
// Sending runs inside the page's server action: allow time for a few thousand SMS.
export const maxDuration = 300;

type BroadcastStatus = "sending" | "sent" | "partial" | "failed";

const STATUS: Record<BroadcastStatus, { label: string; tone: "neutral" | "solid" | "success" | "warning" | "danger" }> = {
  sending: { label: "Илгээж байна", tone: "warning" },
  sent: { label: "Илгээсэн", tone: "success" },
  partial: { label: "Хэсэгчлэн", tone: "warning" },
  failed: { label: "Амжилтгүй", tone: "danger" },
};

type Row = {
  id: string;
  created_by: string | null;
  segment: StoredSegment;
  text: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  sms_parts: number;
  status: BroadcastStatus;
  error: string | null;
  created_at: string;
};

export default async function AdminBroadcastsPage() {
  const profile = await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("broadcasts")
    .select("id, created_by, segment, text, recipient_count, sent_count, failed_count, sms_parts, status, error, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as Row[];

  const authorIds = [...new Set(rows.map((r) => r.created_by).filter((v): v is string => Boolean(v)))];
  const { data: authors } = authorIds.length
    ? await supabase.from("profiles").select("id, full_name, phone").in("id", authorIds)
    : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };
  const authorName = new Map((authors ?? []).map((a) => [a.id as string, (a.full_name ?? a.phone ?? "—") as string]));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Мэдэгдэл / Broadcast</h1>

      {profile.role === "super_admin" ? (
        <BroadcastComposer />
      ) : (
        <p className="rounded bg-muted p-4 text-sm text-muted-foreground">SMS мэдэгдлийг зөвхөн super admin илгээнэ. Та түүхийг харах боломжтой.</p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Илгээсэн түүх</h2>
        {error ? (
          <p className="rounded border border-danger p-4 text-danger">
            {/relation .* does not exist|Could not find the table/i.test(error.message)
              ? "broadcasts хүснэгт алга. 20261219000015 migration-г хэрэгжүүлнэ үү."
              : "Түүх ачаалахад алдаа гарлаа."}
          </p>
        ) : null}
        <DesktopTable>
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                {["Огноо", "Сегмент", "Мессеж", "Хүлээн авагч", "Илгээсэн", "Амжилтгүй", "Зардал", "Төлөв", "Илгээгч"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(r.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{describeSegment(r.segment)}</td>
                  <td className="max-w-sm px-4 py-3">
                    <p className="line-clamp-3 whitespace-pre-wrap" title={r.text}>{r.text}</p>
                  </td>
                  <td className="px-4 py-3">{r.recipient_count}</td>
                  <td className="px-4 py-3">{r.sent_count}</td>
                  <td className="px-4 py-3" title={r.error ?? undefined}>{r.failed_count}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatMNT(smsCost(r.sms_parts, r.sent_count))}</td>
                  <td className="px-4 py-3"><Badge tone={STATUS[r.status]?.tone ?? "neutral"}>{STATUS[r.status]?.label ?? r.status}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3">{r.created_by ? authorName.get(r.created_by) ?? "—" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DesktopTable>
        <MobileCards label="Илгээсэн түүх">
          {rows.map((r) => (
            <MobileCard key={r.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{describeSegment(r.segment)}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(r.created_at)}
                    {r.created_by ? ` · ${authorName.get(r.created_by) ?? "—"}` : ""}
                  </p>
                </div>
                <Badge tone={STATUS[r.status]?.tone ?? "neutral"} className="shrink-0">{STATUS[r.status]?.label ?? r.status}</Badge>
              </div>
              <p className="line-clamp-4 whitespace-pre-wrap">{r.text}</p>
              <CardStats
                items={[
                  { label: "Илгээсэн", value: `${r.sent_count}/${r.recipient_count}` },
                  { label: "Амжилтгүй", value: <span className={r.failed_count ? "text-danger" : undefined}>{r.failed_count}</span> },
                  { label: "Зардал", value: formatMNT(smsCost(r.sms_parts, r.sent_count)) },
                ]}
              />
            </MobileCard>
          ))}
        </MobileCards>
        {!rows.length && !error ? <ListEmpty>Одоогоор мэдэгдэл илгээгээгүй</ListEmpty> : null}
      </section>
    </div>
  );
}
