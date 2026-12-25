import { CircleAlert, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CustomerControl } from "@/features/admin/customers/customer-control";
import { Figure, OrdersFigure, SpendRhythm } from "@/features/admin/customers/customer-hero";
import { CncPanel, OrdersPanel, PointsPanel, ReviewsPanel } from "@/features/admin/customers/customer-panels";
import { LEDGER_KINDS, ROLE_LABEL, formatPoints, type LedgerKind } from "@/features/admin/customers/labels";
import { getCustomerDetail } from "@/features/admin/customers/queries";
import { SEGMENT_LABEL, isRefundDue, monthlySpend, summarizeCustomer } from "@/features/admin/customers/summary";
import { BackLink } from "@/features/admin/ui/back-link";
import { Badge } from "@/features/admin/ui/badge";
import { Card } from "@/features/admin/ui/card";
import { CopyValue } from "@/features/admin/ui/copy-value";
import { ScrollRow } from "@/features/admin/ui/filter-segment";
import { RelativeTime } from "@/features/admin/ui/relative-time";
import { requireRole } from "@/lib/auth";
import { formatDate, formatDateTime, formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Харилцагч" };

const TABS = ["orders", "cnc", "points", "reviews"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { orders: "Захиалга", cnc: "CNC хүсэлт", points: "Оноо", reviews: "Сэтгэгдэл" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AdminCustomerPage({ params, searchParams }: PageProps<"/admin/customers/[id]">) {
  const me = await requireRole(["operator", "super_admin"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!z.guid().safeParse(id).success) notFound();
  const data = await getCustomerDetail(id);
  if (!data) notFound();
  const { profile: p, addresses, orders, cnc, ledger, ledgerError, staffNames, reviews } = data;

  const tab = TABS.find((t) => t === one(sp.tab)) ?? "orders";
  const kind: LedgerKind = LEDGER_KINDS.find((k) => k.key === one(sp.kind))?.key ?? "all";
  const now = new Date();
  const summary = summarizeCustomer(orders, now);
  const refund = orders.find(isRefundDue);
  const name = p.fullName || "Нэргүй";

  const base = `/admin/customers/${id}`;
  // Each list stops at its newest rows (queries.ts); «200+» says there are more.
  const count = (rows: number, cap: number) => (rows ? `${rows}${rows >= cap ? "+" : ""}` : "");
  const counts: Record<Tab, string> = { orders: count(orders.length, 200), cnc: count(cnc.length, 100), points: "", reviews: count(reviews.length, 100) };

  return (
    <div className="space-y-6">
      <BackLink href="/admin/customers">Харилцагчид</BackLink>

      {/* Who this is, what they are worth, how regular they are: all in view while on the phone with them. */}
      <section aria-labelledby="customer-name" className="overflow-hidden rounded-2xl bg-card">
        <div className="flex min-w-0 items-center gap-5 p-5 sm:p-7">
          <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-secondary text-2xl font-semibold uppercase sm:size-22 sm:text-4xl">
            {[...name][0]}
          </span>
          <div className="min-w-0 space-y-2.5">
            <h1 id="customer-name" title={name} className="truncate text-3xl font-semibold tracking-tight sm:text-4xl">
              {name}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5">
              {p.role === "customer" ? null : <Badge tone="solid">{ROLE_LABEL[p.role]}</Badge>}
              <Badge>{SEGMENT_LABEL[summary.segment]}</Badge>
            </div>
          </div>
        </div>

        {summary.unpaid > 0 ? (
          <ul aria-label="Анхаарах зүйл" className="flex flex-wrap gap-2 px-5 pb-5 sm:px-7">
            <li>
              <Link
                href={base}
                scroll={false}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-warning-surface px-3 text-sm font-medium text-warning hover:bg-warning/20"
              >
                <CircleAlert className="size-4" aria-hidden />
                Төлөөгүй захиалга {summary.unpaid}
              </Link>
            </li>
          </ul>
        ) : null}

        {refund ? (
          <Strip>
            <p className="font-medium">Мөнгө буцаах шаардлагатай: {summary.refundDue} захиалга</p>
            <Link href={`/admin/orders/${refund.id}`} className="underline underline-offset-4">
              {refund.number} руу очих
            </Link>
          </Strip>
        ) : null}
        {p.deletionRequestedAt ? (
          <Strip>
            <p>
              <span className="font-medium">Бүртгэлээ устгах хүсэлт илгээсэн</span> ({formatDateTime(p.deletionRequestedAt)}). Утсаар холбогдож баталгаажуулна уу.
            </p>
          </Strip>
        ) : null}

        <div className="grid gap-8 border-t border-hairline p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-12">
          <dl className="grid grid-cols-2 content-start gap-6 sm:grid-cols-4">
            <Figure lead label="Нийт худалдан авалт" value={formatMNT(summary.spend)} />
            <OrdersFigure summary={summary} />
            <Figure label="Оноо" value={formatPoints(p.pointsBalance)} />
          </dl>
          <SpendRhythm months={monthlySpend(orders, now)} />
        </div>
      </section>

      {/* On a phone: how to reach them, their history, then what can be changed. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section aria-label="Харилцагчийн түүх" className="overflow-hidden rounded-2xl bg-card max-lg:order-2">
          <ScrollRow label="Харилцагчийн түүхийн хэсэг" className="flex border-b border-hairline px-2 sm:px-4">
            {TABS.map((t) => (
              <Link
                key={t}
                href={t === "orders" ? base : `${base}?tab=${t}`}
                scroll={false}
                aria-current={t === tab ? "page" : undefined}
                className={cn(
                  "relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-3.5 text-sm focus-visible:-outline-offset-2",
                  t === tab
                    ? "font-medium text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {TAB_LABEL[t]}
                {counts[t] ? <span className="text-xs tabular-nums text-muted-foreground">{counts[t]}</span> : null}
              </Link>
            ))}
          </ScrollRow>
          <div className="p-5 sm:p-6">
            <h2 className="sr-only">{TAB_LABEL[tab]}</h2>
            {tab === "orders" ? (
              <OrdersPanel orders={orders} page={Number(one(sp.page)) || 1} pageHref={(n) => (n > 1 ? `${base}?page=${n}` : base)} phone={p.phone} />
            ) : tab === "cnc" ? (
              <CncPanel requests={cnc} />
            ) : tab === "points" ? (
              <PointsPanel
                ledger={ledger}
                error={ledgerError}
                staffNames={staffNames}
                orderNumbers={new Map(orders.map((o) => [o.id, o.number]))}
                kind={kind}
                kindHref={(k) => `${base}?tab=points${k === "all" ? "" : `&kind=${k}`}`}
              />
            ) : (
              <ReviewsPanel reviews={reviews} />
            )}
          </div>
        </section>

        <div className="max-lg:contents lg:space-y-6">
          <Card className="p-5 text-sm max-lg:order-1">
            <h2 className="mb-2 font-medium">Холбоо барих</h2>
            <dl className="divide-y divide-hairline">
              <InfoRow label="Утас">
                {p.phone ? (
                  <span className="flex items-center gap-4">
                    <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1.5 font-medium tabular-nums underline-offset-4 hover:underline">
                      <Phone className="size-3.5" aria-hidden />
                      {p.phone.replace(/^(\d{4})(\d{4})$/, "$1 $2")}
                    </a>
                    <CopyValue value={p.phone} label="Утас" />
                  </span>
                ) : (
                  "—"
                )}
              </InfoRow>
              {p.email ? (
                <InfoRow label="Имэйл">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="truncate" title={p.email}>
                      {p.email}
                    </span>
                    <CopyValue value={p.email} label="Имэйл" />
                  </span>
                </InfoRow>
              ) : null}
              <InfoRow label="Урамшууллын SMS">{p.marketingOptOut ? <span className="text-muted-foreground">Татгалзсан</span> : "Авна"}</InfoRow>
              {p.birthday ? <InfoRow label="Төрсөн өдөр">{formatDate(p.birthday)}</InfoRow> : null}
              {p.car ? <InfoRow label="Машин">{p.car}</InfoRow> : null}
              <InfoRow label="Бүртгүүлсэн">{formatDate(p.createdAt)}</InfoRow>
              <InfoRow label="Сүүлд захиалсан">{summary.lastOrderAt ? <RelativeTime value={summary.lastOrderAt} /> : "—"}</InfoRow>
            </dl>
          </Card>

          <Card className="space-y-3 p-5 max-lg:order-3">
            <h2 className="font-medium">Удирдах</h2>
            <CustomerControl userId={p.id} role={p.role} balance={p.pointsBalance} isSelf={me.id === p.id} superAdmin={me.role === "super_admin"} />
          </Card>

          {addresses.length ? (
            <Card className="p-5 text-sm max-lg:order-4">
              <h2 className="mb-2 font-medium">Хадгалсан хаяг ({addresses.length})</h2>
              <ul className="divide-y divide-hairline">
                {addresses.map((a) => (
                  <li key={a.id} className="space-y-0.5 py-2">
                    <p className="flex items-center gap-2">
                      <span className="font-medium">{a.label || "Хаяг"}</span>
                      {a.is_default ? <Badge>Үндсэн</Badge> : null}
                    </p>
                    <p className="wrap-anywhere">{[a.province, a.district, a.detail].filter(Boolean).join(", ")}</p>
                    {a.note ? <p className="text-xs text-muted-foreground">{a.note}</p> : null}
                    <p className="text-xs text-muted-foreground">
                      {a.recipient_name} · {a.phone}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Work that is waiting, across the whole width of the card. */
function Strip({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-danger/10 px-5 py-3 text-sm text-danger sm:px-7">
      {children}
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}
