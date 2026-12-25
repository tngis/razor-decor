import { Plus, Tag } from "lucide-react";
import Link from "next/link";
import { Button } from "@/features/admin/ui/button";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { PageHeader } from "@/features/admin/ui/page-header";
import { SwitchedOff } from "@/features/admin/ui/switched-off";
import { EventList } from "@/features/sale-events/admin/event-list";
import { listSaleEvents } from "@/features/sale-events/admin/queries";
import { saleStatus, type SaleStatus } from "@/features/sale-events/admin/schema";
import { isSaleEventsEnabled } from "@/features/sale-events/queries";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Арга хэмжээ" };

const ORDER: Record<SaleStatus, number> = { live: 0, scheduled: 1, draft: 2, stopped: 3, ended: 4 };

export default async function AdminPromotionsPage() {
  const profile = await requireRole(["operator", "super_admin"]);
  const [{ events, error }, enabled] = await Promise.all([listSaleEvents(), isSaleEventsEnabled()]);
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const now = Date.now();
  const cards = events
    .map((e) => ({ ...e, status: saleStatus(e, e.orderLines > 0, now), past: Date.parse(e.ends_at) <= now }))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || Date.parse(b.starts_at) - Date.parse(a.starts_at));

  const create = (
    <Button asChild size="sm">
      <Link href="/admin/promotions/new">
        <Plus />
        Арга хэмжээ үүсгэх
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Арга хэмжээ"
        count={cards.length}
        description="Шинэ жил, Цагаан сар, Наадам г.м. нэртэй, хугацаатай хямдрал. Хугацаа эхлэхэд үнэ буурч, дуусахад өөрөө буцна. Нэг бараа хоёр арга хэмжээнд орвол аль хямд үнэ нь үйлчилнэ."
        actions={cards.length ? create : undefined}
      />

      {!enabled ? (
        <SwitchedOff role={profile.role}>Арга хэмжээ унтраалттай байна: үнэ нь дэлгүүр болон захиалгад үйлчлэхгүй.</SwitchedOff>
      ) : null}
      {error ? <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">Ачаалж чадсангүй: {error}</p> : null}

      {cards.length ? (
        <EventList events={cards} enabled={enabled} />
      ) : error ? null : (
        <EmptyState
          icon={Tag}
          title="Арга хэмжээ хараахан алга"
          description="Жишээ нь: Шинэ жилийн хямдрал, 12/20–1/2, сонгосон бараанд 10–30%. Бараа бүрд өөр хувь эсвэл дүн өгч болно."
          action={create}
        />
      )}
    </div>
  );
}
