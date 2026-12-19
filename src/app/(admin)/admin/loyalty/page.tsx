import Link from "next/link";
import { REASON_LABEL, formatDelta, formatPoints, type PointsReason } from "@/features/admin/customers/labels";
import { LoyaltySettingsForm } from "@/features/admin/customers/loyalty-settings-form";
import { getLoyaltyOverview } from "@/features/admin/customers/queries";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatMNT } from "@/lib/format";

export const metadata = { title: "Урамшууллын оноо" };

const REASONS = Object.keys(REASON_LABEL) as PointsReason[];

export default async function AdminLoyaltyPage() {
  const me = await requireRole(["operator", "super_admin"]);
  const { settings, settingsUpdatedAt, stats, statsError, recent, recentError, names, top } = await getLoyaltyOverview();
  const earnPercent = Math.round(settings.earn_rate * 10_000) / 100;

  const cards = stats
    ? [
        { label: "Олгосон оноо", value: formatPoints(stats.issued), sub: `Сүүлийн 30 хоногт +${formatPoints(stats.issued_recent)}` },
        { label: "Ашигласан оноо", value: formatPoints(stats.redeemed), sub: `Сүүлийн 30 хоногт −${formatPoints(stats.redeemed_recent)}` },
        { label: "Үлдэгдэл (нийт)", value: formatPoints(stats.outstanding), sub: `≈ ${formatMNT(stats.outstanding * settings.point_value)} өр төлбөр` },
        { label: "Оноотой харилцагч", value: formatPoints(stats.holders), sub: "Үлдэгдэл > 0" },
      ]
    : [];
  const byReason = new Map((stats?.by_reason ?? []).map((r) => [r.reason, r]));

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold">Урамшууллын оноо</h1>

      {statsError ? <p role="alert" className="rounded bg-danger/10 p-4 text-sm text-danger">Статистик ачаалж чадсангүй: {statsError}</p> : null}
      {cards.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="flex flex-col gap-1 rounded border p-5">
              <span className="text-sm text-muted-foreground">{c.label}</span>
              <span className="font-display text-3xl font-bold">{c.value}</span>
              <span className="text-xs text-muted-foreground">{c.sub}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-8 xl:grid-cols-2">
        <section className="flex flex-col gap-3 rounded border p-5">
          <h2 className="text-xl font-semibold">Тохиргоо</h2>
          {me.role === "super_admin" ? (
            <LoyaltySettingsForm earnRate={settings.earn_rate} pointValue={settings.point_value} />
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
              <dt className="text-muted-foreground">Цуглуулах хувь</dt><dd>{earnPercent}%</dd>
              <dt className="text-muted-foreground">1 онооны үнэ</dt><dd>{formatMNT(settings.point_value)}</dd>
            </dl>
          )}
          <p className="text-xs text-muted-foreground">
            Жишээ: {formatMNT(100_000)} бараа → {formatPoints(Math.floor(100_000 * settings.earn_rate))} оноо.
            {settingsUpdatedAt ? ` Шинэчилсэн: ${formatDateTime(settingsUpdatedAt)}.` : ""}
            {me.role !== "super_admin" ? " Зөвхөн super admin өөрчилнө." : ""}
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Шалтгаанаар</h2>
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Шалтгаан</th>
                  <th className="px-4 py-3 text-right font-semibold">Нийт</th>
                  <th className="px-4 py-3 text-right font-semibold">30 хоног</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {REASONS.map((reason) => {
                  const r = byReason.get(reason);
                  return (
                    <tr key={reason}>
                      <td className="px-4 py-3">{REASON_LABEL[reason]}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {r?.total ? formatDelta(r.total) : "0"} <span className="text-muted-foreground">({r?.count ?? 0})</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {r?.total_recent ? formatDelta(r.total_recent) : "0"} <span className="text-muted-foreground">({r?.count_recent ?? 0})</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_360px]">
        <section className="flex min-w-0 flex-col gap-3">
          <h2 className="text-xl font-semibold">Сүүлийн гүйлгээ</h2>
          {recentError ? <p role="alert" className="text-sm text-danger">Ачаалж чадсангүй: {recentError}</p> : null}
          {recent.length ? (
            <div className="overflow-x-auto rounded border">
              <table className="w-full text-sm">
                <thead className="bg-muted text-left">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Огноо</th>
                    <th className="px-4 py-3 font-semibold">Харилцагч</th>
                    <th className="px-4 py-3 font-semibold">Шалтгаан</th>
                    <th className="px-4 py-3 text-right font-semibold">Оноо</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {recent.map((l) => {
                    const c = names.get(l.userId);
                    const by = l.createdBy ? names.get(l.createdBy) : undefined;
                    return (
                      <tr key={l.id} className="hover:bg-muted/50">
                        <td className="whitespace-nowrap px-4 py-3">{formatDateTime(l.createdAt)}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Link href={`/admin/customers/${l.userId}`} className="font-semibold underline-offset-4 hover:underline">
                            {c?.fullName || c?.phone || "Харилцагч"}
                          </Link>
                          {c?.fullName && c.phone ? <span className="text-muted-foreground"> · {c.phone}</span> : null}
                        </td>
                        <td className="px-4 py-3">
                          {REASON_LABEL[l.reason] ?? l.reason}
                          {l.orderId ? (
                            <> · <Link href={`/admin/orders/${l.orderId}`} className="underline underline-offset-4">{l.note ?? "захиалга"}</Link></>
                          ) : l.note ? <span className="text-muted-foreground"> · {l.note}</span> : null}
                          {l.createdBy ? <span className="text-muted-foreground"> · {by?.fullName || by?.phone || "ажилтан"}</span> : null}
                        </td>
                        <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${l.delta > 0 ? "text-success" : ""}`}>{formatDelta(l.delta)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : !recentError ? (
            <p className="rounded bg-muted p-4 text-sm text-muted-foreground">Гүйлгээ алга</p>
          ) : null}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Их оноотой харилцагч</h2>
          {top.length ? (
            <ol className="divide-y rounded border">
              {top.map((t, i) => (
                <li key={t.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                    <Link href={`/admin/customers/${t.id}`} className="font-semibold underline-offset-4 hover:underline">{t.fullName || t.phone || "Нэргүй"}</Link>
                  </span>
                  <span className="font-semibold">{formatPoints(t.pointsBalance)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded bg-muted p-4 text-sm text-muted-foreground">Оноотой харилцагч алга</p>
          )}
          <Link href="/admin/customers?sort=points" className="text-sm underline underline-offset-4">Бүгдийг харах →</Link>
        </section>
      </div>
    </div>
  );
}
