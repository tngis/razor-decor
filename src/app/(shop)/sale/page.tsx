import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Container, EmptyState } from "@/components/ui/misc";
import { ProductGrid } from "@/features/catalog/components/product-card";
import { Breadcrumbs } from "@/features/catalog/components/product-listing";
import { getAllProducts } from "@/features/catalog/queries";
import { SaleCountdown } from "@/features/sale-events/countdown";
import { getLiveSaleEvents, isSaleEventsEnabled } from "@/features/sale-events/queries";
import { productSale, variantSale } from "@/features/sale-events/types";

export const metadata: Metadata = { title: "Хямдрал", description: "Явагдаж буй хямдралын арга хэмжээ, хасалттай бараа" };

// Short window so a sale that starts/ends shows up quickly; prices at checkout are always exact.
export const revalidate = 60;

export default async function SalePage() {
  if (!(await isSaleEventsEnabled())) notFound();
  const [events, products] = await Promise.all([getLiveSaleEvents(), getAllProducts()]);
  const onSale = products.filter((p) => productSale(p));

  // Group products under the event whose price currently wins for them.
  const byEvent = new Map<string, typeof onSale>();
  for (const p of onSale) {
    const ids = new Set(p.variants.flatMap((v) => (variantSale(v) ? [variantSale(v)!.eventId] : [])));
    for (const id of ids) byEvent.set(id, [...(byEvent.get(id) ?? []), p]);
  }
  const sections = events.map((e) => ({ event: e, products: byEvent.get(e.id) ?? [] })).filter((s) => s.products.length);

  return (
    <Container className="flex flex-col gap-10 pb-16 pt-6 md:pt-8">
      <Breadcrumbs items={[{ href: "/", label: "Нүүр" }, { label: "Хямдрал" }]} />
      <h1 className="text-[32px] font-bold leading-tight md:text-[40px]">Хямдрал</h1>
      {sections.length ? (
        sections.map(({ event, products: list }) => (
          <section key={event.id} className="flex flex-col gap-6">
            {event.bannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.bannerUrl} alt={event.name} className="aspect-[3/1] w-full rounded object-cover" />
            ) : null}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="text-[28px] font-semibold">{event.name}</h2>
                {event.description ? <p className="max-w-2xl text-muted-foreground">{event.description}</p> : null}
              </div>
              <SaleCountdown endsAt={event.endsAt} className="rounded bg-danger px-3 py-1.5 text-sm font-semibold text-white" />
            </div>
            <ProductGrid products={list} />
          </section>
        ))
      ) : (
        <EmptyState
          title="Одоогоор хямдрал алга"
          description="Удахгүй шинэ хямдрал зарлагдана. Бүх бүтээгдэхүүнээс сонголтоо хийгээрэй."
          action={
            <Button asChild>
              <Link href="/products">Бүтээгдэхүүн үзэх</Link>
            </Button>
          }
        />
      )}
    </Container>
  );
}
