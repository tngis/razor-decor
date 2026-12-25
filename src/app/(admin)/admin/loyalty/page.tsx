import Link from "next/link";
import { REASON_LABEL, formatDelta, formatPoints, type PointsReason } from "@/features/admin/customers/labels";
import { LedgerTable } from "@/features/admin/customers/ledger-table";
import { LoyaltySettingsForm } from "@/features/admin/customers/loyalty-settings-form";
import { getLoyaltyOverview, profileName } from "@/features/admin/customers/queries";
import { Card } from "@/features/admin/ui/card";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Stat } from "@/features/admin/ui/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader } from "@/features/admin/ui/table";
import { requireRole } from "@/lib/auth";
import { formatMNT } from "@/lib/format";

export const metadata = { title: "Урамшууллын оноо" };

const REASONS = Object.keys(REASON_LABEL) as PointsReason[];

export default async function AdminLoyaltyPage() {
  const me = await requireRole(["operator", "super_admin"]);
  const { settings, settingsUpdatedAt, stats, statsError, recent, recentError, names, top } = await getLoyaltyOverview();
  const byReason = new Map((stats?.by_reason ?? []).map((r) => [r.reason, r]));

  return (
    <div className="space-y-6">
      <PageHeader title="Урамшууллын оноо" description={me.role === "super_admin" ? undefined : "Тохиргоог зөвхөн супер админ өөрчилнө."} />

      {stats ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat value={formatPoints(stats.issued)} label="Олгосон оноо" hint={`Сүүлийн 30 хоногт +${formatPoints(stats.issued_recent)}`} />
          <Stat value={formatPoints(stats.redeemed)} label="Ашигласан оноо" hint={`Сүүлийн 30 хоногт −${formatPoints(stats.redeemed_recent)}`} />
          <Stat value={formatPoints(stats.outstanding)} label="Үлдэгдэл оноо" hint={`≈ ${formatMNT(stats.outstanding * settings.point_value)} өр төлбөр`} />
          <Stat value={formatPoints(stats.holders)} label="Оноотой харилцагч" />
        </div>
      ) : (
        <Failed detail={statsError}>Статистик ачаалж чадсангүй.</Failed>
      )}

      {me.role === "super_admin" ? (
        <LoyaltySettingsForm earnRate={settings.earn_rate} pointValue={settings.point_value} savedAt={settingsUpdatedAt} />
      ) : (
        <Card className="flex flex-wrap gap-x-10 gap-y-3 p-5 text-sm sm:p-6">
          <p>
            <span className="block text-xs text-muted-foreground">Оноо цуглуулах хувь</span>
            {Math.round(settings.earn_rate * 10_000) / 100}%
          </p>
          <p>
            <span className="block text-xs text-muted-foreground">1 онооны үнэ</span>
            {formatMNT(settings.point_value)}
          </p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-medium">Шалтгаанаар</h2>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Шалтгаан</TableHead>
                  <TableHead className="text-right">Нийт</TableHead>
                  <TableHead className="text-right">30 хоног</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {REASONS.map((reason) => {
                  const r = byReason.get(reason);
                  return (
                    <tr key={reason}>
                      <TableCell>{REASON_LABEL[reason]}</TableCell>
                      <Sum total={r?.total} count={r?.count} />
                      <Sum total={r?.total_recent} count={r?.count_recent} />
                    </tr>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-medium">Их оноотой харилцагч</h2>
            {top.length ? (
              <Link href="/admin/customers?sort=points" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Бүгдийг харах
              </Link>
            ) : null}
          </div>
          <Card className="p-5">
            {top.length ? (
              <ol className="space-y-2 text-sm">
                {top.map((t, i) => (
                  <li key={t.id} className="flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="w-5 shrink-0 tabular-nums text-muted-foreground">{i + 1}.</span>
                      <Link href={`/admin/customers/${t.id}`} className="truncate underline-offset-4 hover:underline">
                        {profileName(t) ?? "Нэргүй"}
                      </Link>
                    </span>
                    <span className="font-medium tabular-nums">{formatPoints(t.pointsBalance)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">Оноотой харилцагч алга.</p>
            )}
          </Card>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">Сүүлийн гүйлгээ</h2>
        {recentError ? (
          <Failed detail={recentError}>Гүйлгээг ачаалж чадсангүй.</Failed>
        ) : recent.length ? (
          <LedgerTable
            rows={recent.map((l) => {
              const customer = names.get(l.userId);
              return {
                id: String(l.id),
                userId: l.userId,
                customer: profileName(customer) ?? "Харилцагч",
                phone: customer?.fullName ? customer.phone : null,
                reason: REASON_LABEL[l.reason] ?? l.reason,
                orderId: l.orderId,
                note: l.note,
                by: l.createdBy ? (profileName(names.get(l.createdBy)) ?? "ажилтан") : null,
                delta: l.delta,
                createdAt: l.createdAt,
              };
            })}
          />
        ) : (
          <Card className="p-5 text-sm text-muted-foreground">Гүйлгээ алга.</Card>
        )}
      </section>
    </div>
  );
}

function Sum({ total, count }: { total?: number; count?: number }) {
  return (
    <TableCell className="whitespace-nowrap text-right tabular-nums">
      {/* The table has to fit a phone: there the count goes under the sum. */}
      {total ? formatDelta(total) : "0"} <span className="block text-muted-foreground sm:inline">({count ?? 0})</span>
    </TableCell>
  );
}

function Failed({ detail, children }: { detail?: string | null; children: string }) {
  if (detail) console.error("AdminLoyaltyPage", detail);
  return (
    <Card role="alert" className="p-5 text-sm text-danger">
      {children} Хуудсаа шинэчилнэ үү.
    </Card>
  );
}
