import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import { CancelOrderButton, RunExpiryButton, TimeLeft } from "@/features/admin/catalog-ops/reservation-actions";
import { variantLabel } from "@/features/admin/catalog-ops/variant-label";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/features/orders/status";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DesktopTable, ListEmpty, MobileCard, MobileCards } from "@/features/admin/ui/responsive-list";
import type { OrderStatus } from "@/types/domain";

export const metadata = { title: "Нөөцлөлт" };

const STATUS_LABEL = { active: "Идэвхтэй", committed: "Зарагдсан", released: "Суллагдсан" } as const;
type ReservationStatus = keyof typeof STATUS_LABEL;
const STATUS_TONE: Record<ReservationStatus, "warning" | "success" | "neutral"> = { active: "warning", committed: "success", released: "neutral" };

type Row = {
  id: string;
  quantity: number;
  status: ReservationStatus;
  expires_at: string;
  created_at: string;
  order: { id: string; number: string; status: OrderStatus; customer_name: string; phone: string } | null;
  variant: { id: string; sku: string; options: Record<string, string> | null; product: { name: string } | null } | null;
};

const SELECT =
  "id, quantity, status, expires_at, created_at, order:orders(id, number, status, customer_name, phone), variant:product_variants(id, sku, options, product:products(name))";

async function loadReservations(current: ReservationStatus | undefined) {
  const supabase = await createClient();
  const [activeRes, otherRes, reservedRes] = await Promise.all([
    // Every active reservation is always loaded: it drives the summary and counter check.
    supabase.from("inventory_reservations").select(SELECT).eq("status", "active").order("expires_at").limit(2000),
    current === "active"
      ? Promise.resolve({ data: [], error: null })
      : (() => {
          let q = supabase.from("inventory_reservations").select(SELECT).order("created_at", { ascending: false }).limit(300);
          q = current ? q.eq("status", current) : q.neq("status", "active");
          return q;
        })(),
    supabase.from("product_variants").select("id, sku, reserved, product:products(name)").gt("reserved", 0).limit(2000),
  ]);

  // Snapshot taken with the query so "expired" matches the rows shown.
  return { activeRes, otherRes, reservedRes, serverNow: Date.now() };
}

export default async function AdminReservationsPage({ searchParams }: PageProps<"/admin/reservations">) {
  await requireRole(["operator", "super_admin"]);
  const { status } = await searchParams;
  const current = typeof status === "string" && Object.hasOwn(STATUS_LABEL, status) ? (status as ReservationStatus) : undefined;

  const { activeRes, otherRes, reservedRes, serverNow } = await loadReservations(current);
  const active = (activeRes.data ?? []) as unknown as Row[];
  const others = (otherRes.data ?? []) as unknown as Row[];
  const rows = current && current !== "active" ? others : current === "active" ? active : [...active, ...others];

  const expired = active.filter((r) => new Date(r.expires_at).getTime() < serverNow);
  const expiredOrders = new Set(expired.map((r) => r.order?.id)).size;
  const pendingOrders = new Set(active.map((r) => r.order?.id)).size;
  const totalUnits = active.reduce((s, r) => s + r.quantity, 0);
  // Active reservation whose order is no longer awaiting payment: should never happen.
  const orphaned = active.filter((r) => r.order?.status !== "pending_payment");

  // variant.reserved must equal the sum of its active reservations.
  const sumByVariant = new Map<string, number>();
  for (const r of active) if (r.variant) sumByVariant.set(r.variant.id, (sumByVariant.get(r.variant.id) ?? 0) + r.quantity);
  const counters = (reservedRes.data ?? []) as unknown as { id: string; sku: string; reserved: number; product: { name: string } | null }[];
  const mismatched = counters
    .map((v) => ({ ...v, accounted: sumByVariant.get(v.id) ?? 0 }))
    .filter((v) => v.reserved !== v.accounted);
  for (const [id, sum] of sumByVariant) {
    if (!counters.some((c) => c.id === id)) {
      const r = active.find((a) => a.variant?.id === id);
      mismatched.push({ id, sku: r?.variant?.sku ?? id, reserved: 0, product: r?.variant?.product ?? null, accounted: sum });
    }
  }

  const stats = [
    { label: "Түгжигдсэн ширхэг", value: totalUnits },
    { label: "Төлбөр хүлээж буй захиалга", value: pendingOrders },
    { label: "Хугацаа дууссан захиалга", value: expiredOrders, warn: expiredOrders > 0 },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold">Нөөцлөлт</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Төлбөр хүлээж буй захиалга барааг хугацаатай түгжинэ. Хугацаа дууссан захиалгыг 5 минут тутам автоматаар цуцалдаг (QPay төлбөр шалгагдаж буй бол 5 минут хүлээнэ).
          </p>
        </div>
        <RunExpiryButton expiredCount={expiredOrders} />
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1 rounded-lg border bg-background p-4 sm:p-5">
            <span className="text-xs text-muted-foreground sm:text-sm">{s.label}</span>
            <span className={cn("font-display text-2xl font-bold sm:text-3xl", s.warn && "text-warning")}>{s.value}</span>
          </div>
        ))}
      </div>

      {expiredOrders > 0 ? (
        <p className="rounded border border-warning/40 bg-warning/10 p-4 text-sm">
          {expiredOrders} захиалгын түгжээний хугацаа дууссан боловч цуцлагдаагүй байна. Удаан үлдэж байвал pg_cron ажиллахгүй байж магадгүй — «Хугацаа дууссаныг одоо суллах» товчийг дарна уу.
        </p>
      ) : null}

      {orphaned.length || mismatched.length ? (
        <div className="flex flex-col gap-2 rounded border border-danger/40 bg-danger/5 p-4 text-sm">
          <p className="font-semibold text-danger">Тоолуурын зөрүү илэрлээ</p>
          {orphaned.length ? (
            <p>
              {orphaned.length} идэвхтэй түгжээ төлбөр хүлээгээгүй захиалгад хамаарч байна:{" "}
              {[...new Set(orphaned.map((r) => r.order?.number))].join(", ")}.
            </p>
          ) : null}
          {mismatched.length ? (
            <ul className="list-inside list-disc">
              {mismatched.map((v) => (
                <li key={v.id}>
                  {v.product?.name} <span className="font-mono text-xs">{v.sku}</span>: тоолуур {v.reserved}, идэвхтэй түгжээ {v.accounted}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-muted-foreground">Эдгээрийг гараар бүү засаарай — хөгжүүлэгчид мэдэгдэнэ үү.</p>
        </div>
      ) : null}

      <nav className="flex flex-wrap gap-2" aria-label="Төлөв">
        {[undefined, ...(Object.keys(STATUS_LABEL) as ReservationStatus[])].map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/admin/reservations?status=${s}` : "/admin/reservations"}
            className={cn("rounded-full border px-3 py-1.5 text-sm", current === s ? "border-foreground bg-foreground text-background" : "border-border-strong")}
          >
            {s ? STATUS_LABEL[s] : "Бүгд"}
            {s === "active" ? <span className="opacity-60"> {active.length}</span> : null}
          </Link>
        ))}
      </nav>

      {activeRes.error || otherRes.error ? (
        <p className="text-sm text-danger">Ачаалж чадсангүй: {(activeRes.error ?? otherRes.error)?.message}</p>
      ) : null}

      <DesktopTable>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              {["Захиалга", "Бараа", "Тоо", "Төлөв", "Дуусах хугацаа", ""].map((h, i) => (
                <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id} className="align-top hover:bg-muted/50">
                <td className="whitespace-nowrap px-4 py-3">
                  {r.order ? (
                    <>
                      <Link href={`/admin/orders/${r.order.id}`} className="font-semibold underline-offset-4 hover:underline">{r.order.number}</Link>
                      <span className="block text-xs text-muted-foreground">{r.order.customer_name} · {r.order.phone}</span>
                      <Badge tone={ORDER_STATUS_TONE[r.order.status]} className="mt-1">{ORDER_STATUS_LABEL[r.order.status]}</Badge>
                    </>
                  ) : "—"}
                </td>
                <td className="px-4 py-3">
                  {r.variant?.product?.name ?? "—"}
                  <span className="block text-xs text-muted-foreground">
                    <span className="font-mono">{r.variant?.sku}</span> · {variantLabel(r.variant?.options ?? null)}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums">{r.quantity}</td>
                <td className="px-4 py-3"><Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge></td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatDateTime(r.expires_at)}
                  {r.status === "active" ? (
                    <span className="block text-xs"><TimeLeft expiresAt={r.expires_at} serverNow={serverNow} /></span>
                  ) : (
                    <span className="block text-xs text-muted-foreground">Үүссэн {formatDateTime(r.created_at)}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {r.status === "active" && r.order?.status === "pending_payment" ? (
                    <CancelOrderButton orderId={r.order.id} orderNumber={r.order.number} />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DesktopTable>
      <MobileCards label="Түгжээнүүд">
        {rows.map((r) => (
          <MobileCard key={r.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {r.order ? (
                  <Link href={`/admin/orders/${r.order.id}`} className="font-mono font-semibold">{r.order.number}</Link>
                ) : (
                  <span>—</span>
                )}
                {r.order ? <p className="truncate text-xs text-muted-foreground">{r.order.customer_name} · {r.order.phone}</p> : null}
              </div>
              <Badge tone={STATUS_TONE[r.status]} className="shrink-0">{STATUS_LABEL[r.status]}</Badge>
            </div>
            <div>
              <p>
                {r.variant?.product?.name ?? "—"} <span className="font-semibold tabular-nums">× {r.quantity}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono">{r.variant?.sku}</span> · {variantLabel(r.variant?.options ?? null)}
              </p>
            </div>
            <div className="flex items-end justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {r.status === "active" ? (
                  <>
                    Дуусах {formatDateTime(r.expires_at)}
                    <span className="block text-foreground"><TimeLeft expiresAt={r.expires_at} serverNow={serverNow} /></span>
                  </>
                ) : (
                  <>Үүссэн {formatDateTime(r.created_at)}</>
                )}
              </p>
              {r.order ? <Badge tone={ORDER_STATUS_TONE[r.order.status]}>{ORDER_STATUS_LABEL[r.order.status]}</Badge> : null}
            </div>
            {r.status === "active" && r.order?.status === "pending_payment" ? (
              <CancelOrderButton orderId={r.order.id} orderNumber={r.order.number} />
            ) : null}
          </MobileCard>
        ))}
      </MobileCards>
      {!rows.length ? <ListEmpty>Түгжээ алга</ListEmpty> : null}
    </div>
  );
}
