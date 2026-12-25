import { MessageSquareText } from "lucide-react";
import Link from "next/link";
import { firstParam } from "@/features/admin/finance/range";
import { likeTerm } from "@/features/admin/like-term";
import { REVIEW_STATUS_LABEL, REVIEW_STATUSES, isOneOf } from "@/features/admin/moderation/labels";
import { ReviewsList, type AdminReviewRow } from "@/features/admin/moderation/reviews-list";
import { ReviewsToolbar } from "@/features/admin/moderation/reviews-toolbar";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterPanel } from "@/features/admin/ui/filter-chip";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SegmentedNav } from "@/features/admin/ui/segmented-nav";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Сэтгэгдэл" };

const PER_PAGE = 30;

type Embedded = {
  products: { name: string; slug: string; is_active: boolean } | null;
  order_items: { order_id: string; orders: { number: string } | null } | null;
};

export default async function AdminReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const status = isOneOf(REVIEW_STATUSES, sp.status) ? sp.status : undefined;
  const rating = ["1", "2", "3", "4", "5"].find((n) => n === sp.rating);
  const q = (firstParam(sp.q) ?? "").trim().slice(0, 60);
  const like = likeTerm(q);
  const page = Math.max(0, (Number.parseInt(firstParam(sp.page) ?? "", 10) || 1) - 1);

  const db = await createClient();
  let query = db
    .from("reviews")
    .select(`id, user_id, author_name, rating, body, images, status, created_at, products${like ? "!inner" : ""}(name, slug, is_active), order_items(order_id, orders(number))`, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1);
  if (status) query = query.eq("status", status);
  if (rating) query = query.eq("rating", Number(rating));
  if (like) query = query.ilike("products.name", `%${like}%`);
  const [{ data, count, error }, { count: hidden }] = await Promise.all([
    query,
    db.from("reviews").select("id", { count: "exact", head: true }).eq("status", "hidden"),
  ]);
  if (error) console.error("AdminReviewsPage", error);

  const signed = await signCustomerUploads((data ?? []).flatMap((r) => (r.images as string[] | null) ?? []));
  const rows: AdminReviewRow[] = (data ?? []).map((r) => {
    const e = r as unknown as Embedded;
    return {
      id: r.id,
      productName: e.products?.name ?? "Устгасан бараа",
      // A hidden product has no page in the shop.
      productSlug: e.products?.is_active ? e.products.slug : null,
      orderId: e.order_items?.order_id ?? null,
      orderNumber: e.order_items?.orders?.number ?? null,
      userId: r.user_id,
      authorName: r.author_name,
      rating: r.rating,
      body: r.body,
      images: ((r.images as string[] | null) ?? []).map((p) => signed.get(p)).filter((u): u is string => !!u),
      status: r.status,
      createdAt: r.created_at,
    };
  });

  const href = makeHref("/admin/reviews", { status, rating, q });
  const filtered = !!status || !!rating || !!q;
  leaveEmptyPage(page, rows, error, href());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Сэтгэгдэл"
        count={count ?? undefined}
        description="Нуусан сэтгэгдэл дэлгүүрт харагдахгүй бөгөөд барааны дундаж үнэлгээнээс автоматаар хасагдана."
      />

      <SegmentedNav
        label="Сэтгэгдлийн төлөв"
        tabs={[
          { label: "Бүгд", href: href({ status: "" }), active: !status },
          ...REVIEW_STATUSES.map((s) => ({ label: REVIEW_STATUS_LABEL[s], href: href({ status: s }), active: status === s, count: s === "hidden" ? (hidden ?? 0) : undefined })),
        ]}
      />

      <FilterPanel>
        <ReviewsToolbar />
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Сэтгэгдлийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title={filtered ? "Тохирох сэтгэгдэл алга" : "Сэтгэгдэл алга"}
          description={filtered ? "Шүүлтүүрээ өөрчилж эсвэл цэвэрлээд дахин үзнэ үү." : "Харилцагч авсан бараандаа сэтгэгдэл бичмэгц энд харагдана."}
          action={
            filtered ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/reviews">Бүх сэтгэгдэл харах</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ReviewsList rows={rows} />
          <Pager page={page} perPage={PER_PAGE} total={count ?? 0} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
