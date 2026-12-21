import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/misc";
import { SaleEventForm } from "@/features/sale-events/admin/event-form";
import { getOtherOpenEvents, getPickerProducts, getSaleEventInput } from "@/features/sale-events/admin/queries";
import { SALE_STATUS_LABEL, saleStatus } from "@/features/sale-events/admin/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Арга хэмжээ засах · Хямдрал" };

export default async function EditSaleEventPage({ params }: PageProps<"/admin/promotions/[id]">) {
  await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const [event, products, others, { count }] = await Promise.all([
    getSaleEventInput(id),
    getPickerProducts(),
    getOtherOpenEvents(id),
    supabase.from("order_items").select("id", { count: "exact", head: true }).eq("sale_event_id", id),
  ]);
  if (!event) notFound();
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const status = saleStatus(event.row, Date.now());
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{event.row.name}</h1>
        <Badge tone={status === "live" ? "success" : status === "scheduled" ? "warning" : status === "ended" ? "danger" : "neutral"}>
          {SALE_STATUS_LABEL[status]}
        </Badge>
        {status === "live" ? (
          <Link href="/sale" className="text-sm underline underline-offset-4" target="_blank">
            Дэлгүүрт харах
          </Link>
        ) : null}
      </div>
      {count ? <p className="text-sm text-muted-foreground">Энэ арга хэмжээгээр {count} захиалгын мөр үнэлэгдсэн.</p> : null}
      <SaleEventForm key={id} initial={event.input} products={products} others={others} orderLines={count ?? 0} />
    </div>
  );
}
