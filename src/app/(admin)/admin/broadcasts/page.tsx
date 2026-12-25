import { MessageSquareText } from "lucide-react";
import { NewBroadcastButton } from "@/features/admin/broadcasts/composer";
import { describeSegment, type StoredSegment } from "@/features/admin/broadcasts/segments";
import { smsCost } from "@/features/admin/broadcasts/sms";
import { getProfileNames, profileName } from "@/features/admin/customers/queries";
import { firstParam } from "@/features/admin/finance/range";
import type { BadgeTone } from "@/features/admin/ui/badge";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { MessageCard } from "@/features/admin/ui/message-card";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { requireRole } from "@/lib/auth";
import { formatMNT } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "SMS мэдэгдэл" };
// Sending runs inside the page's server action: allow time for a few thousand SMS.
export const maxDuration = 300;

const PER_PAGE = 20;

type BroadcastStatus = "sending" | "sent" | "partial" | "failed";

const STATUS: Record<BroadcastStatus, { label: string; tone: BadgeTone }> = {
  sending: { label: "Илгээж байна", tone: "warning" },
  sent: { label: "Илгээсэн", tone: "neutral" },
  partial: { label: "Хэсэгчлэн", tone: "warning" },
  failed: { label: "Амжилтгүй", tone: "danger" },
};

export default async function AdminBroadcastsPage({ searchParams }: PageProps<"/admin/broadcasts">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const page = Math.max(0, (Number.parseInt(firstParam((await searchParams).page) ?? "", 10) || 1) - 1);
  const db = await createClient();
  const { data, count, error } = await db
    .from("broadcasts")
    .select("id, created_by, segment, text, recipient_count, sent_count, failed_count, sms_parts, status, error, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1);
  const rows = data ?? [];
  leaveEmptyPage(page, rows, error, "/admin/broadcasts");
  if (error) console.error("AdminBroadcastsPage", error);
  const names = await getProfileNames(rows.flatMap((r) => (r.created_by ? [r.created_by] : [])));
  const canSend = profile.role === "super_admin";
  const href = makeHref("/admin/broadcasts", {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="SMS мэдэгдэл"
        count={count ?? undefined}
        description={canSend ? "Хямдрал, мэдээгээ харилцагчдын утсанд SMS-ээр илгээнэ. Илгээсэн SMS бүр төлбөртэй." : "SMS-ийг зөвхөн супер админ илгээнэ. Илгээсэн түүхийг эндээс харна."}
        actions={canSend ? <NewBroadcastButton /> : undefined}
      />

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          {/relation .* does not exist|Could not find the table/i.test(error.message)
            ? "broadcasts хүснэгт алга. 20261219000015 migration-г хэрэгжүүлнэ үү."
            : "Түүхийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү."}
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="Илгээсэн SMS алга" description="Эхлээд «Утасны жагсаалт»-аар өөрийн дугаар руу илгээж туршиж болно." />
      ) : (
        <>
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.id}>
                <MessageCard
                  icon={MessageSquareText}
                  title={describeSegment(r.segment as StoredSegment)}
                  badge={STATUS[r.status as BroadcastStatus] ?? { label: r.status, tone: "neutral" }}
                  text={r.text}
                  meta={[profileName(names.get(r.created_by ?? ""))]}
                  at={r.created_at}
                  reached={`${r.sent_count}/${r.recipient_count} хүнд очсон`}
                  rest={[r.failed_count ? `${r.failed_count} амжилтгүй` : "", formatMNT(smsCost(r.sms_parts, r.sent_count))].filter(Boolean).join(" · ")}
                  error={r.failed_count ? r.error : null}
                />
              </li>
            ))}
          </ul>
          <Pager page={page} perPage={PER_PAGE} total={count ?? 0} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
