import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { listSaleEvents } from "@/features/sale-events/admin/queries";
import { SaleEventRowActions } from "@/features/sale-events/admin/row-actions";
import { SALE_STATUS_LABEL, saleStatus, type SaleStatus } from "@/features/sale-events/admin/schema";
import { isSaleEventsEnabled } from "@/features/sale-events/queries";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Хямдрал / Арга хэмжээ" };

const TONE: Record<SaleStatus, "success" | "warning" | "neutral" | "danger"> = {
  live: "success",
  scheduled: "warning",
  ended: "danger",
  inactive: "neutral",
};

const ORDER: Record<SaleStatus, number> = { live: 0, scheduled: 1, inactive: 2, ended: 3 };

export default async function AdminPromotionsPage() {
  await requireRole(["operator", "super_admin"]);
  const [{ events, error }, enabled] = await Promise.all([listSaleEvents(), isSaleEventsEnabled()]);
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const now = Date.now();
  const rows = events
    .map((e) => ({ ...e, status: saleStatus(e, now) }))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || Date.parse(b.starts_at) - Date.parse(a.starts_at));

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Хямдрал / Арга хэмжээ</h1>
          <p className="text-sm text-muted-foreground">
            Хугацаат хямдрал. Идэвхтэй арга хэмжээний үнэ дэлгүүрт хасалттай харагдаж, захиалгын үнэ мөн түүгээр бодогдоно.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/promotions/new">Арга хэмжээ нэмэх</Link>
        </Button>
      </div>

      {!enabled ? (
        <p className="rounded border border-warning/40 bg-warning/10 p-4 text-sm">
          <b>sale_events</b> тохиргоо (feature flag) унтраалттай байна. Хямдрал дэлгүүр болон захиалгад үйлчлэхгүй.{" "}
          <Link href="/admin/feature-flags" className="underline underline-offset-4">
            Тохиргоо
          </Link>
        </p>
      ) : null}
      {error ? <p className="text-sm text-danger">Ачаалж чадсангүй: {error}</p> : null}

      {rows.length ? (
        <ul className="divide-y rounded border">
          {rows.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-4 p-4">
              {e.banner_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.banner_url} alt="" className="h-14 w-28 shrink-0 rounded object-cover" />
              ) : (
                <div className="flex h-14 w-28 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground">Баннергүй</div>
              )}
              <div className="min-w-0 flex-1">
                <Link href={`/admin/promotions/${e.id}`} className="font-semibold hover:underline">
                  {e.name}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge tone={TONE[e.status]}>{SALE_STATUS_LABEL[e.status]}</Badge>
                  <span>
                    {formatDateTime(e.starts_at)} – {formatDateTime(e.ends_at)}
                  </span>
                  <span>{e.itemCount} мөр</span>
                  {e.orderLines ? <span>{e.orderLines} захиалгын мөрөнд үйлчилсэн</span> : null}
                  {e.priority ? <span>эрэмбэ {e.priority}</span> : null}
                </div>
              </div>
              <SaleEventRowActions id={e.id} isActive={e.is_active} orderLines={e.orderLines} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Арга хэмжээ алга" description="Эхний хямдралаа үүсгээрэй: нэр, хугацаа, бараа, хувь/дүн." />
      )}
      <p className="text-xs text-muted-foreground">
        Цагийг Улаанбаатарын цагаар харуулав. Дэлгүүрийн хуудас хадгалах үед шинэчлэгдэнэ; товлосон хямдралын эхлэл/төгсгөл хэдэн минутын
        зөрүүтэй харагдаж болох ч захиалгын үнэ яг тухайн мөчийн үнээр бодогдоно.
      </p>
    </div>
  );
}
