import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { firstParam } from "@/features/admin/finance/range";
import { getOtherOpenEvents, getPickerProducts, getSaleEventInput } from "@/features/sale-events/admin/queries";
import { EventStudio } from "@/features/sale-events/admin/studio/event-studio";
import { isSaleEventsEnabled } from "@/features/sale-events/queries";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const loadEvent = cache(async (id: string) => (z.guid().safeParse(id).success ? getSaleEventInput(id) : null));

export async function generateMetadata({ params }: PageProps<"/admin/promotions/[id]">): Promise<Metadata> {
  const event = await loadEvent((await params).id);
  return { title: event ? `${event.row.name} · Арга хэмжээ` : "Арга хэмжээ олдсонгүй" };
}

export default async function EditSaleEventPage({ params, searchParams }: PageProps<"/admin/promotions/[id]">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  const event = await loadEvent(id);
  if (!event) notFound();
  const supabase = await createClient();
  const [products, others, enabled, { count }, query] = await Promise.all([
    getPickerProducts(),
    getOtherOpenEvents(id),
    isSaleEventsEnabled(),
    supabase.from("order_items").select("id", { count: "exact", head: true }).eq("sale_event_id", id),
    searchParams,
  ]);
  return (
    <EventStudio
      key={id}
      id={id}
      initial={event.input}
      saved={event.row}
      products={products}
      others={others}
      orderLines={count ?? 0}
      enabled={enabled}
      canSwitch={profile.role === "super_admin"}
      initialStep={firstParam(query.step)}
      // eslint-disable-next-line react-hooks/purity -- request time of a dynamic admin page
      serverNow={Date.now()}
    />
  );
}
