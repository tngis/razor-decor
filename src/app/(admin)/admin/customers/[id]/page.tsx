import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Badge, Stars } from "@/components/ui/misc";
import { REASON_LABEL, ROLE_LABEL, ROLE_TONE, formatDelta, formatPoints } from "@/features/admin/customers/labels";
import { PointsAdjustForm } from "@/features/admin/customers/points-adjust-form";
import { getCustomerDetail } from "@/features/admin/customers/queries";
import { RoleForm } from "@/features/admin/customers/role-form";
import { CNC_STATUS_LABEL, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDate, formatDateTime, formatMNT } from "@/lib/format";

export const metadata = { title: "Харилцагч" };

const PAID_STATUSES = new Set(["paid", "processing", "shipped", "delivered"]);

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">
        {title}
        {count !== undefined ? <span className="ml-2 text-base font-normal text-muted-foreground">{count}</span> : null}
      </h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded bg-muted p-4 text-sm text-muted-foreground">{children}</p>;
}

export default async function AdminCustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  const me = await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const data = await getCustomerDetail(id);
  if (!data) notFound();
  const { profile: p, addresses, orders, cnc, ledger, ledgerError, staffNames, reviews } = data;

  const paid = orders.filter((o) => PAID_STATUSES.has(o.status));
  const paidTotal = paid.reduce((s, o) => s + o.total, 0);

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_360px]">
      <div className="flex min-w-0 flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Link href="/admin/customers" className="text-sm text-muted-foreground underline-offset-4 hover:underline">← Харилцагчид</Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold">{p.fullName || "Нэргүй"}</h1>
            <Badge tone={ROLE_TONE[p.role]}>{ROLE_LABEL[p.role]}</Badge>
            {p.marketingOptOut ? <Badge tone="neutral">Маркетинг SMS-ээс татгалзсан</Badge> : null}
          </div>
          {p.deletionRequestedAt ? (
            <p role="alert" className="rounded border border-danger/40 bg-danger/5 px-4 py-3 text-sm">
              Харилцагч {formatDateTime(p.deletionRequestedAt)}-нд бүртгэлээ устгах хүсэлт илгээсэн. Утсаар холбогдож баталгаажуулна уу.
            </p>
          ) : null}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
            <dt className="text-muted-foreground">Утас</dt><dd>{p.phone ?? "—"}</dd>
            <dt className="text-muted-foreground">Имэйл</dt><dd>{p.email ?? "—"}</dd>
            <dt className="text-muted-foreground">Бүртгүүлсэн</dt><dd>{formatDateTime(p.createdAt)}</dd>
            {p.birthday ? <><dt className="text-muted-foreground">Төрсөн өдөр</dt><dd>{formatDate(p.birthday)}</dd></> : null}
            {p.car ? <><dt className="text-muted-foreground">Машин</dt><dd>{p.car}</dd></> : null}
          </dl>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded border p-5">
            <span className="text-sm text-muted-foreground">Нийт худалдан авалт</span>
            <span className="font-display text-2xl font-bold">{formatMNT(paidTotal)}</span>
            <span className="text-xs text-muted-foreground">{paid.length} төлөгдсөн захиалга</span>
          </div>
          <div className="flex flex-col gap-1 rounded border p-5">
            <span className="text-sm text-muted-foreground">Захиалга</span>
            <span className="font-display text-2xl font-bold">{orders.length}</span>
            <span className="text-xs text-muted-foreground">{orders[0] ? `Сүүлд: ${formatDate(orders[0].created_at)}` : "Захиалаагүй"}</span>
          </div>
          <div className="flex flex-col gap-1 rounded border p-5">
            <span className="text-sm text-muted-foreground">Онооны үлдэгдэл</span>
            <span className="font-display text-2xl font-bold">{formatPoints(p.pointsBalance)}</span>
            <span className="text-xs text-muted-foreground">CNC хүсэлт: {cnc.length}</span>
          </div>
        </div>

        <Section title="Захиалга" count={orders.length}>
          {orders.length ? (
            <div className="overflow-x-auto rounded border">
              <table className="w-full text-sm">
                <thead className="bg-muted text-left">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Дугаар</th>
                    <th className="px-4 py-3 font-semibold">Огноо</th>
                    <th className="px-4 py-3 text-right font-semibold">Дүн</th>
                    <th className="px-4 py-3 text-right font-semibold">Оноо</th>
                    <th className="px-4 py-3 font-semibold">Төлөв</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-muted/50">
                      <td className="whitespace-nowrap px-4 py-3">
                        <Link href={`/admin/orders/${o.id}`} className="font-semibold underline-offset-4 hover:underline">{o.number}</Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{formatDateTime(o.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">{formatMNT(o.total)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-muted-foreground">
                        {o.points_earned ? `+${formatPoints(o.points_earned)}` : ""}
                        {o.points_earned && o.points_used ? " / " : ""}
                        {o.points_used ? `−${formatPoints(o.points_used)}` : ""}
                        {!o.points_earned && !o.points_used ? "—" : ""}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3"><Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Захиалга алга</Empty>
          )}
        </Section>

        <Section title="CNC хүсэлт" count={cnc.length}>
          {cnc.length ? (
            <ul className="divide-y rounded border">
              {cnc.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div className="flex flex-col">
                    <Link href={`/admin/cnc/${c.id}`} className="font-semibold underline-offset-4 hover:underline">{c.number}</Link>
                    <span className="text-muted-foreground">{c.material} · {c.quantity} ш · {formatDate(c.created_at)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {c.quote_amount ? <span>{formatMNT(c.quote_amount)}</span> : null}
                    <Badge>{CNC_STATUS_LABEL[c.status]}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>CNC хүсэлт алга</Empty>
          )}
        </Section>

        <Section title="Онооны түүх" count={ledger.length}>
          {ledgerError ? <p role="alert" className="text-sm text-danger">Ачаалж чадсангүй: {ledgerError}</p> : null}
          {ledger.length ? (
            <ul className="divide-y rounded border">
              {ledger.map((l) => {
                const by = l.createdBy ? staffNames.get(l.createdBy) : undefined;
                return (
                  <li key={l.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                    <div className="flex min-w-0 flex-col">
                      <span>{REASON_LABEL[l.reason] ?? l.reason}</span>
                      <span className="text-muted-foreground">
                        {formatDateTime(l.createdAt)}
                        {l.orderId ? (
                          <> · <Link href={`/admin/orders/${l.orderId}`} className="underline underline-offset-4">{l.note ?? "захиалга"}</Link></>
                        ) : l.note ? ` · ${l.note}` : ""}
                        {l.createdBy ? ` · ${by?.fullName || by?.phone || "ажилтан"}` : ""}
                      </span>
                    </div>
                    <span className={l.delta > 0 ? "font-semibold text-success" : "font-semibold"}>{formatDelta(l.delta)}</span>
                  </li>
                );
              })}
            </ul>
          ) : !ledgerError ? (
            <Empty>Онооны түүх алга</Empty>
          ) : null}
        </Section>

        <Section title="Сэтгэгдэл" count={reviews.length}>
          {reviews.length ? (
            <ul className="divide-y rounded border">
              {reviews.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={r.rating} />
                    {r.product ? (
                      <Link href={`/products/${r.product.slug}`} className="font-semibold underline-offset-4 hover:underline">{r.product.name}</Link>
                    ) : null}
                    {r.status === "hidden" ? <Badge tone="warning">Нуусан</Badge> : null}
                    <span className="text-muted-foreground">{formatDate(r.createdAt)}</span>
                  </div>
                  {r.body ? <p className="whitespace-pre-line">{r.body}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Сэтгэгдэл алга</Empty>
          )}
        </Section>
      </div>

      <aside className="flex flex-col gap-6">
        <PointsAdjustForm userId={p.id} balance={p.pointsBalance} />
        {me.role === "super_admin" ? <RoleForm userId={p.id} role={p.role} isSelf={me.id === p.id} /> : null}
        <Section title="Хаяг" count={addresses.length}>
          {addresses.length ? (
            <ul className="flex flex-col gap-3">
              {addresses.map((a) => (
                <li key={a.id} className="flex flex-col gap-0.5 rounded border p-4 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{a.label || a.recipient_name}</span>
                    {a.is_default ? <Badge tone="solid">Үндсэн</Badge> : null}
                  </div>
                  <span>{a.recipient_name} · {a.phone}</span>
                  <span className="text-muted-foreground">{a.province}, {a.district}, {a.detail}</span>
                  {a.note ? <span className="text-muted-foreground">{a.note}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Хадгалсан хаяг алга</Empty>
          )}
        </Section>
      </aside>
    </div>
  );
}
