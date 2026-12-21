import { AnnouncementComposer } from "@/features/admin/notifications/composer";
import { describeAudience, type StoredAudience } from "@/features/admin/notifications/schema";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Сайт доторх мэдэгдэл" };

type Row = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  segment: StoredAudience;
  recipient_count: number;
  created_by: string | null;
  created_at: string;
};

export default async function AdminNotificationsPage() {
  const profile = await requireRole(["operator", "super_admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .select("id, title, body, href, segment, recipient_count, created_by, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as Row[];

  const authorIds = [...new Set(rows.map((r) => r.created_by).filter((v): v is string => Boolean(v)))];
  const { data: authors } = authorIds.length
    ? await supabase.from("profiles").select("id, full_name, phone").in("id", authorIds)
    : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };
  const authorName = new Map((authors ?? []).map((a) => [a.id as string, (a.full_name ?? a.phone ?? "—") as string]));

  const { data: flag } = await supabase.from("feature_flags").select("enabled").eq("key", "notifications").maybeSingle();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">Сайт доторх мэдэгдэл</h1>
        <p className="text-sm text-muted-foreground">
          Харилцагчийн толгойн хонх болон «Миний булан → Мэдэгдэл» хэсэгт харагдана. Захиалга, CNC, буцаалтын төлөв өөрчлөгдөхөд автоматаар илгээгдэнэ.
        </p>
      </div>

      {flag && !flag.enabled ? (
        <p className="rounded border border-warning p-4 text-sm text-warning">
          `notifications` feature flag унтраалттай байна: харилцагчдад хонх харагдахгүй, автомат мэдэгдэл үүсэхгүй.
        </p>
      ) : null}

      {profile.role === "super_admin" ? (
        <AnnouncementComposer />
      ) : (
        <p className="rounded bg-muted p-4 text-sm text-muted-foreground">Мэдэгдлийг зөвхөн super admin илгээнэ. Та түүхийг харах боломжтой.</p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Илгээсэн түүх</h2>
        {error ? (
          <p className="rounded border border-danger p-4 text-danger">
            {/relation .* does not exist|Could not find the table/i.test(error.message)
              ? "announcements хүснэгт алга. 20261219000016 migration-г хэрэгжүүлнэ үү."
              : "Түүх ачаалахад алдаа гарлаа."}
          </p>
        ) : null}
        <DesktopTable>
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                {["Огноо", "Сегмент", "Мэдэгдэл", "Холбоос", "Хүлээн авагч", "Илгээгч"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(r.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{describeAudience(r.segment)}</td>
                  <td className="max-w-sm px-4 py-3">
                    <p className="font-semibold">{r.title}</p>
                    {r.body ? <p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground" title={r.body}>{r.body}</p> : null}
                  </td>
                  <td className="max-w-48 break-all px-4 py-3 text-muted-foreground">{r.href ?? "—"}</td>
                  <td className="px-4 py-3">{r.recipient_count}</td>
                  <td className="whitespace-nowrap px-4 py-3">{r.created_by ? authorName.get(r.created_by) ?? "—" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DesktopTable>
        <MobileCards label="Илгээсэн түүх">
          {rows.map((r) => (
            <MobileCard key={r.id}>
              <div>
                <p className="font-semibold">{r.title}</p>
                {r.body ? <p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground">{r.body}</p> : null}
                {r.href ? <p className="mt-1 break-all text-xs text-muted-foreground">{r.href}</p> : null}
              </div>
              <p className="text-xs text-muted-foreground">
                {describeAudience(r.segment)} · {r.recipient_count} хүлээн авагч
                <span className="block">
                  {formatDateTime(r.created_at)}
                  {r.created_by ? ` · ${authorName.get(r.created_by) ?? "—"}` : ""}
                </span>
              </p>
            </MobileCard>
          ))}
        </MobileCards>
        {!rows.length && !error ? <ListEmpty>Одоогоор мэдэгдэл илгээгээгүй</ListEmpty> : null}
      </section>
    </div>
  );
}
