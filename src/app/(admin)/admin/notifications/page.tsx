import { Bell, Megaphone } from "lucide-react";
import { getProfileNames, profileName } from "@/features/admin/customers/queries";
import { firstParam } from "@/features/admin/finance/range";
import { NewAnnouncementButton } from "@/features/admin/notifications/composer";
import { describeAudience, type StoredAudience } from "@/features/admin/notifications/schema";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { MessageCard } from "@/features/admin/ui/message-card";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SwitchedOff } from "@/features/admin/ui/switched-off";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Сайтын мэдэгдэл" };

const PER_PAGE = 20;

/** How many have opened each one. Customers' own notifications are closed to staff, so the count is made with the service role. */
async function readCounts(ids: string[]): Promise<Map<string, number>> {
  const db = createAdminClient();
  const counts = await Promise.all(ids.map((id) => db.from("notifications").select("id", { count: "exact", head: true }).eq("announcement_id", id).not("read_at", "is", null)));
  return new Map(ids.map((id, n) => [id, counts[n].count ?? 0]));
}

export default async function AdminNotificationsPage({ searchParams }: PageProps<"/admin/notifications">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const page = Math.max(0, (Number.parseInt(firstParam((await searchParams).page) ?? "", 10) || 1) - 1);
  const db = await createClient();
  const [{ data, count, error }, { data: flag }] = await Promise.all([
    db
      .from("announcements")
      .select("id, title, body, href, segment, recipient_count, created_by, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1),
    db.from("feature_flags").select("enabled").eq("key", "notifications").maybeSingle(),
  ]);
  const rows = data ?? [];
  leaveEmptyPage(page, rows, error, "/admin/notifications");
  if (error) console.error("AdminNotificationsPage", error);
  const [names, read] = await Promise.all([getProfileNames(rows.flatMap((r) => (r.created_by ? [r.created_by] : []))), readCounts(rows.map((r) => r.id))]);
  const canSend = profile.role === "super_admin";
  const href = makeHref("/admin/notifications", {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Сайтын мэдэгдэл"
        count={count ?? undefined}
        tip="Захиалга, CNC хүсэлт, буцаалтын төлөв өөрчлөгдөхөд мэдэгдэл автоматаар очдог. Тэдгээр нь энд харагдахгүй."
        description={canSend ? "Хямдрал, мэдээгээ бүртгэлтэй харилцагчдын хонх руу илгээнэ." : "Мэдэгдлийг зөвхөн супер админ илгээнэ. Илгээсэн түүхийг эндээс харна."}
        actions={canSend ? <NewAnnouncementButton /> : undefined}
      />

      {flag && !flag.enabled ? (
        <SwitchedOff role={profile.role}>Мэдэгдэл унтраалттай байна: харилцагчдад хонх харагдахгүй, автомат мэдэгдэл үүсэхгүй.</SwitchedOff>
      ) : null}

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          {/relation .* does not exist|Could not find the table/i.test(error.message)
            ? "announcements хүснэгт алга. 20261219000016 migration-г хэрэгжүүлнэ үү."
            : "Түүхийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү."}
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={Bell} title="Илгээсэн мэдэгдэл алга" description="Жишээ нь: «Шинэ жилийн хямдрал эхэллээ» эсвэл «Амралтын өдрүүдийн цагийн хуваарь»." />
      ) : (
        <>
          <ul className="space-y-3">
            {rows.map((r) => {
              const opened = read.get(r.id) ?? 0;
              return (
                <li key={r.id}>
                  <MessageCard
                    icon={Megaphone}
                    title={r.title}
                    badge={{ label: "Илгээсэн", tone: "neutral" }}
                    text={r.body}
                    meta={[describeAudience(r.segment as StoredAudience), r.href, profileName(names.get(r.created_by ?? ""))]}
                    at={r.created_at}
                    reached={`${r.recipient_count} харилцагчид очсон`}
                    rest={`${opened} уншсан (${r.recipient_count ? Math.round((opened / r.recipient_count) * 100) : 0}%)`}
                  />
                </li>
              );
            })}
          </ul>
          <Pager page={page} perPage={PER_PAGE} total={count ?? 0} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
