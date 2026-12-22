import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { OrderList } from "@/features/orders/order-list";
import { getMyOrders } from "@/features/orders/queries";
import { CNC_STATUS_LABEL, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/features/orders/status";
import { Avatar } from "@/features/profile/avatar";
import { getAccountFlags } from "@/features/profile/flags";
import { getAccountOverview, getMyProfileDetails, profileCompletion } from "@/features/profile/queries";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatMNT } from "@/lib/format";

export const metadata: Metadata = { title: "Миний булан", robots: { index: false } };

function StatCard({ label, value, sub, href }: { label: string; value: string; sub?: string; href?: string }) {
  const body = (
    <>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-display text-2xl font-bold sm:text-3xl">{value}</span>
      {sub ? <span className="text-[13px] text-muted-foreground">{sub}</span> : null}
    </>
  );
  const cls = "flex min-w-0 flex-col gap-1 rounded border p-4 sm:p-5";
  return href ? (
    <Link href={href} className={`${cls} hover:bg-muted`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default async function AccountPage() {
  const profile = await requireProfile("/account");
  const [details, overview, orders, flags] = await Promise.all([
    getMyProfileDetails(),
    getAccountOverview(profile.id),
    getMyOrders("all", 3),
    getAccountFlags(),
  ]);
  const completion = details ? profileCompletion(details) : null;
  const latest = overview.latestOrder;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <Avatar name={profile.fullName} url={details?.avatarUrl ?? null} className="size-14 text-lg sm:size-16" />
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight sm:text-[34px]">Сайн байна уу, {profile.fullName ?? "хэрэглэгч"}</h1>
          <p className="text-muted-foreground">{profile.phone}</p>
        </div>
      </div>

      {details?.deletionRequestedAt ? (
        <div role="status" className="rounded border border-warning/40 bg-warning/10 p-4 text-sm">
          Бүртгэл устгах хүсэлт {formatDate(details.deletionRequestedAt)}-нд илгээгдсэн. Ажилтан тантай холбогдоно.{" "}
          {flags.profileExtended ? <Link href="/account/profile#account" className="font-semibold underline underline-offset-4">Цуцлах</Link> : null}
        </div>
      ) : null}

      {flags.profileExtended && completion && completion.done < completion.total ? (
        <Link href="/account/profile" className="flex flex-col gap-2 rounded border p-4 hover:bg-muted sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">Мэдээллээ гүйцээгээрэй</span>
            <span className="text-sm text-muted-foreground">{completion.done}/{completion.total}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={completion.total} aria-valuenow={completion.done} aria-label="Профайл бөглөлт">
            <div className="h-full rounded-full bg-foreground" style={{ width: `${Math.round(completion.ratio * 100)}%` }} />
          </div>
          <span className="text-[13px] text-muted-foreground">Зураг, төрсөн өдөр, машины мэдээллээ нэмбэл танд тохирсон санал хүргэнэ.</span>
        </Link>
      ) : null}

      <section aria-label="Тойм" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Захиалга" value={overview.orderCount.toLocaleString("mn-MN")} href="/account/orders" />
        <StatCard label="Нийт худалдан авалт" value={formatMNT(overview.totalSpent)} />
        {flags.loyaltyPoints ? (
          <StatCard
            label="Урамшууллын оноо"
            value={profile.pointsBalance.toLocaleString("mn-MN")}
            sub={`= ${formatMNT(profile.pointsBalance)} хөнгөлөлт`}
            href="/account/points"
          />
        ) : null}
        {flags.cncOrders ? (
          <StatCard label="Идэвхтэй CNC захиалга" value={overview.activeCnc.length.toLocaleString("mn-MN")} href={overview.activeCnc[0] ? `/account/cnc/${overview.activeCnc[0].id}` : "/cnc"} />
        ) : null}
      </section>

      {latest ? (
        <Link href={`/account/orders/${latest.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded bg-muted p-5 hover:bg-border">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">Сүүлийн захиалга · {formatDate(latest.createdAt)}</span>
            <span className="text-lg font-semibold">{latest.number} · {formatMNT(latest.total)}</span>
          </div>
          <Badge tone={ORDER_STATUS_TONE[latest.status]} className={ORDER_STATUS_TONE[latest.status] === "neutral" ? "bg-background" : undefined}>{ORDER_STATUS_LABEL[latest.status]}</Badge>
        </Link>
      ) : null}

      {flags.cncOrders && overview.activeCnc.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">CNC захиалгууд</h2>
          <ul className="flex flex-col divide-y rounded border">
            {overview.activeCnc.map((c) => (
              <li key={c.id}>
                <Link href={`/account/cnc/${c.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
                  <span className="flex flex-col">
                    <span className="font-semibold">{c.number}</span>
                    <span className="text-[13px] text-muted-foreground">{formatDate(c.createdAt)}</span>
                  </span>
                  <Badge tone="solid">{CNC_STATUS_LABEL[c.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold">Сүүлийн захиалгууд</h2>
          <Link href="/account/orders" className="text-sm font-semibold underline underline-offset-4">Бүгд</Link>
        </div>
        {orders.length ? (
          <OrderList orders={orders} />
        ) : (
          <EmptyState title="Захиалга алга" action={<Button asChild><Link href="/products">Бүтээгдэхүүн үзэх</Link></Button>} />
        )}
      </section>

      <section aria-label="Түргэн холбоос" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          flags.profileExtended ? { href: "/account/profile", label: "Миний мэдээлэл" } : null,
          { href: "/account/addresses", label: "Хүргэлтийн хаяг" },
          { href: "/track", label: "Захиалга хянах" },
          flags.cncOrders ? { href: "/cnc", label: "CNC захиалга өгөх" } : null,
        ]
          .filter((l): l is { href: string; label: string } => !!l)
          .map((l) => (
            <Link key={l.href} href={l.href} className="flex min-h-12 items-center justify-center rounded border px-3 text-center text-sm font-medium hover:bg-muted">
              {l.label}
            </Link>
          ))}
      </section>
    </div>
  );
}
