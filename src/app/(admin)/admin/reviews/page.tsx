import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { isOneOf, REVIEW_STATUS_LABEL, REVIEW_STATUSES, type ReviewStatus } from "@/features/admin/moderation/labels";
import { ReviewsList, type AdminReviewRow } from "@/features/admin/moderation/reviews-list";
import { signCustomerUploads } from "@/features/admin/moderation/storage";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Сэтгэгдэл" };

type Embedded = {
  products: { name: string; slug: string } | null;
  order_items: { order_id: string; orders: { number: string } | null } | null;
};

function href(params: { status?: string; rating?: string; q?: string }) {
  const sp = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
  const s = sp.toString();
  return s ? `/admin/reviews?${s}` : "/admin/reviews";
}

export default async function AdminReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const status = isOneOf(REVIEW_STATUSES, sp.status) ? sp.status : undefined;
  const ratingNum = Number(sp.rating);
  const rating = Number.isInteger(ratingNum) && ratingNum >= 1 && ratingNum <= 5 ? ratingNum : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const like = q.replace(/[%_\\]/g, "");

  const supabase = await createClient();
  let query = supabase
    .from("reviews")
    .select(`id, author_name, rating, body, images, status, created_at, products${like ? "!inner" : ""}(name, slug), order_items(order_id, orders(number))`)
    .order("created_at", { ascending: false })
    .limit(300);
  if (status) query = query.eq("status", status);
  if (rating) query = query.eq("rating", rating);
  if (like) query = query.ilike("products.name", `%${like}%`);
  const { data, error } = await query;
  if (error) console.error(error);

  const reviews = data ?? [];
  const signed = await signCustomerUploads(reviews.flatMap((r) => (r.images as string[] | null) ?? []));
  const rows: AdminReviewRow[] = reviews.map((r) => {
    const e = r as unknown as Embedded;
    return {
      id: r.id,
      productName: e.products?.name ?? "—",
      productSlug: e.products?.slug ?? null,
      orderId: e.order_items?.order_id ?? null,
      orderNumber: e.order_items?.orders?.number ?? null,
      authorName: r.author_name,
      rating: r.rating,
      body: r.body,
      images: ((r.images as string[] | null) ?? []).map((p) => signed.get(p)).filter((u): u is string => !!u),
      status: r.status,
      createdAt: r.created_at,
    };
  });

  const ratingStr = rating ? String(rating) : undefined;
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold">Сэтгэгдэл</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Төлөв">
        {([undefined, ...REVIEW_STATUSES] as (ReviewStatus | undefined)[]).map((s) => (
          <Link
            key={s ?? "all"}
            href={href({ status: s, rating: ratingStr, q })}
            className={cn("rounded-full border px-3 py-1.5 text-sm", status === s ? "border-foreground bg-foreground text-background" : "border-border-strong")}
          >
            {s ? REVIEW_STATUS_LABEL[s] : "Бүгд"}
          </Link>
        ))}
      </nav>
      <form action="/admin/reviews" className="flex flex-wrap items-end gap-2">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <Input name="q" defaultValue={q} placeholder="Барааны нэрээр хайх" aria-label="Барааны нэрээр хайх" className="max-w-xs" />
        <Select name="rating" defaultValue={ratingStr ?? ""} aria-label="Үнэлгээ" className="w-40">
          <option value="">Бүх үнэлгээ</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n})
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">Шүүх</Button>
        {q || rating ? (
          <Button asChild variant="ghost">
            <Link href={href({ status })}>Цэвэрлэх</Link>
          </Button>
        ) : null}
      </form>
      <p className="text-[13px] text-muted-foreground">
        Нуусан сэтгэгдэл дэлгүүрт харагдахгүй бөгөөд барааны дундаж үнэлгээнээс автоматаар хасагдана. Сүүлийн 300 сэтгэгдэл харагдана.
      </p>
      <ReviewsList rows={rows} />
    </div>
  );
}
