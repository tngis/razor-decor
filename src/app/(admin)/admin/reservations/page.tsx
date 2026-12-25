import { AlertTriangle, Clock, Lock } from "lucide-react";
import Link from "next/link";
import { CancelOrderButton, RunExpiryButton, TimeLeft } from "@/features/admin/catalog-ops/reservation-actions";
import { RESERVATION_STATUSES, getActiveReservations, getPastReservations, type ReservedProduct } from "@/features/admin/catalog-ops/reservations";
import { PastReservations } from "@/features/admin/catalog-ops/reservations-table";
import { Badge } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Stat } from "@/features/admin/ui/stat";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Нөөцлөлт" };

export default async function AdminReservationsPage({ searchParams }: PageProps<"/admin/reservations">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const status = RESERVATION_STATUSES.find((s) => s.key === sp.status)?.key ?? "active";
  const product = typeof sp.product === "string" && /^[0-9a-f-]{36}$/i.test(sp.product) ? sp.product : undefined;
  const [active, past] = await Promise.all([getActiveReservations(product), status === "active" ? [] : getPastReservations(status)]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Нөөцлөлт"
        description={
          product
            ? "Нэг барааны нөөцлөлт. Бүгдийг харахын тулд шүүлтийг цэвэрлэнэ үү."
            : "Төлбөр хүлээж буй захиалга барааг хугацаатай түгжинэ. Хугацаа нь дууссан захиалгыг 5 минут тутам автоматаар цуцалдаг."
        }
        actions={
          <>
            {product ? (
              <Button variant="secondary" asChild>
                <Link href="/admin/reservations">Бүх барааг харах</Link>
              </Button>
            ) : null}
            <RunExpiryButton expired={active.expired} />
          </>
        }
      />

      {product ? null : (
        <FilterSegment label="Төлвөөр шүүх">
          {RESERVATION_STATUSES.map((s) => (
            <FilterChip
              key={s.key}
              variant="segment"
              label={s.label}
              count={s.key === "active" ? active.orders || undefined : undefined}
              href={s.key === "active" ? "/admin/reservations" : `/admin/reservations?status=${s.key}`}
              active={status === s.key}
            />
          ))}
        </FilterSegment>
      )}

      {active.orphaned.length ? (
        <Notice icon={AlertTriangle} tone="danger" title={`${active.orphaned.length} түгжээ төлбөр хүлээгээгүй захиалгад хамаарч байна`}>
          {active.orphaned.join(", ")}. Гараар бүү засаарай, хөгжүүлэгчид мэдэгдэнэ үү.
        </Notice>
      ) : null}

      {status !== "active" ? (
        past.length ? (
          <PastReservations rows={past} />
        ) : (
          <EmptyState icon={Lock} title="Энэ төлөвт нөөцлөлт алга" />
        )
      ) : active.products.length === 0 ? (
        <EmptyState
          icon={Lock}
          title="Түгжигдсэн бараа алга"
          description="Төлбөр хүлээж буй захиалга байхгүй тул бүх үлдэгдэл зарах боломжтой."
          action={
            <Button variant="secondary" size="sm" asChild>
              <Link href="/admin/products">Барааны жагсаалт</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat value={`${active.units} ш`} label="Нийт түгжигдсэн" />
            <Stat value={active.orders} label="Төлбөр хүлээж буй захиалга" />
            <Stat value={active.products.length} label="Хамрагдсан бараа" />
            <Stat value={active.expired} label="Хугацаа нь дууссан" warn={active.expired > 0} />
          </div>

          {active.mismatched ? (
            <Notice icon={AlertTriangle} tone="danger" title={`${active.mismatched} бараанд тоолуур ба захиалга зөрж байна`}>
              Хувилбар бүрийн «түгжигдсэн» тоолуур нь нээлттэй захиалгуудын нийлбэртэй тэнцэх ёстой. Зөрсөн хувилбарыг доор «Зөрүү» гэж тэмдэглэв. Гараар бүү засаарай, хөгжүүлэгчид мэдэгдэнэ үү.
            </Notice>
          ) : null}
          {active.expired ? (
            <Notice icon={Clock} title={`${active.expired} захиалгын нөөцийн хугацаа дууссан`}>
              Дараагийн автомат ажиллагаагаар цуцлагдаж, бараа нь суллагдана (QPay төлбөр шалгагдаж буй бол 5 минут хүлээнэ). Удаан үлдвэл дээрх товчоор өөрөө суллана уу.
            </Notice>
          ) : null}

          <div className="space-y-4">
            {active.products.map((p) => (
              <ProductReservations key={p.id} product={p} now={active.now} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Notice({ icon: Icon, tone, title, children }: { icon: typeof Clock; tone?: "danger"; title: string; children: React.ReactNode }) {
  return (
    <Card role="status" className="flex items-start gap-3 p-5 text-sm">
      <Icon className={tone === "danger" ? "mt-0.5 size-5 shrink-0 text-danger" : "mt-0.5 size-5 shrink-0 text-warning"} aria-hidden />
      <div className="space-y-1">
        <p className={tone === "danger" ? "font-medium text-danger" : "font-medium"}>{title}</p>
        <p className="text-muted-foreground">{children}</p>
      </div>
    </Card>
  );
}

function ProductReservations({ product: p, now }: { product: ReservedProduct; now: number }) {
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-medium">
            <Link href={`/admin/products/${p.id}`} className="underline-offset-4 hover:underline">
              {p.name}
            </Link>
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            Боломжит {p.available} · Нөөц {p.stock}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {p.isActive ? null : <Badge>Нуусан</Badge>}
          <Badge className="tabular-nums">{p.held} ш түгжигдсэн</Badge>
        </div>
      </div>
      {p.mismatched.length ? (
        <ul className="space-y-1 rounded-lg bg-danger/10 px-3 py-2 text-sm tabular-nums text-danger">
          {p.mismatched.map((v) => (
            <li key={v.sku}>
              Зөрүү: <span className="font-mono">{v.sku}</span> — тоолуур {v.counter}, захиалга {v.held}
            </li>
          ))}
        </ul>
      ) : null}

      {p.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Нөөц барьж буй нээлттэй захиалга алга, тоолуур ганцаараа үлдсэн байна.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-160 text-sm">
            <caption className="sr-only">{p.name}: нөөц барьж буй захиалгууд</caption>
            <thead className="text-left text-xs text-muted-foreground [&_th]:px-2 [&_th]:pb-2 [&_th]:font-medium">
              <tr>
                <th>Захиалга</th>
                <th>Худалдан авагч</th>
                <th>Хувилбар</th>
                <th>Нөөц дуусах</th>
                <th className="text-right">Түгжсэн</th>
                <th>
                  <span className="sr-only">Үйлдэл</span>
                </th>
              </tr>
            </thead>
            <tbody className="[&_td]:px-2 [&_td]:py-2 [&_th]:px-2 [&_th]:py-2 [&>tr:nth-child(odd)]:bg-muted/40">
              {p.rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <th scope="row" className="rounded-l-md text-left font-medium">
                    {r.order ? (
                      <Link href={`/admin/orders/${r.order.id}`} className="whitespace-nowrap underline-offset-4 hover:underline">
                        {r.order.number}
                      </Link>
                    ) : (
                      "—"
                    )}
                    <span className="block whitespace-nowrap text-xs font-normal tabular-nums text-muted-foreground">{formatDateTime(r.createdAt)}</span>
                  </th>
                  <td>
                    {r.order?.customer ?? "—"}
                    <span className="block text-xs tabular-nums text-muted-foreground">{r.order?.phone}</span>
                  </td>
                  <td>
                    {r.label}
                    <span className="block font-mono text-xs text-muted-foreground">{r.sku}</span>
                  </td>
                  <td className="whitespace-nowrap tabular-nums">
                    {formatDateTime(r.expiresAt)}
                    <span className="block text-xs">
                      <TimeLeft expiresAt={r.expiresAt} serverNow={now} />
                    </span>
                  </td>
                  <td className="text-right font-medium tabular-nums">{r.quantity}</td>
                  <td className="rounded-r-md text-right">
                    {r.order?.status === "pending_payment" ? <CancelOrderButton orderId={r.order.id} orderNumber={r.order.number} /> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
