import { z } from "zod";
import { firstParam } from "@/features/admin/finance/range";
import { getOtherOpenEvents, getPickerProducts, getSaleEventInput } from "@/features/sale-events/admin/queries";
import type { SaleEventInput } from "@/features/sale-events/admin/schema";
import { EventStudio } from "@/features/sale-events/admin/studio/event-studio";
import { isSaleEventsEnabled } from "@/features/sale-events/queries";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Шинэ арга хэмжээ" };

const EMPTY: SaleEventInput = { name: "", description: "", bannerUrl: "", startsAt: "", endsAt: "", isActive: false, priority: 0, items: [] };

export default async function NewSaleEventPage({ searchParams }: PageProps<"/admin/promotions/new">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const copy = z.guid().safeParse(firstParam((await searchParams).copy));
  const [products, others, enabled, source] = await Promise.all([
    getPickerProducts(),
    getOtherOpenEvents(),
    isSaleEventsEnabled(),
    copy.success ? getSaleEventInput(copy.data) : null,
  ]);
  return (
    <EventStudio
      key={source?.row.id ?? "new"}
      id={undefined}
      // The dates stay empty: the copy is for another time.
      initial={source ? { ...source.input, id: undefined, isActive: false, startsAt: "", endsAt: "" } : EMPTY}
      copyOf={source?.row.name}
      saved={null}
      products={products}
      others={others}
      orderLines={0}
      enabled={enabled}
      canSwitch={profile.role === "super_admin"}
      // eslint-disable-next-line react-hooks/purity -- request time of a dynamic admin page
      serverNow={Date.now()}
    />
  );
}
