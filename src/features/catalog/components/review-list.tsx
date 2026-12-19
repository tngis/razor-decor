import { Stars } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import type { Product, Review } from "@/types/domain";

export function ReviewList({ product, reviews }: { product: Product; reviews: Review[] }) {
  return (
    <section id="reviews" className="flex scroll-mt-24 flex-col gap-6 border-t pt-10">
      <h2 className="text-[28px] font-semibold">Үнэлгээ</h2>
      <div className="flex flex-wrap items-center gap-4">
        <span className="font-display text-5xl font-bold">{product.ratingCount ? product.ratingAvg.toFixed(1) : "–"}</span>
        <div className="flex flex-col text-sm">
          <Stars value={product.ratingAvg} className="text-lg" />
          <span className="text-muted-foreground">{product.ratingCount} үнэлгээ</span>
        </div>
        <p className="w-full text-sm text-muted-foreground sm:ml-auto sm:w-auto">Зөвхөн худалдан авсан хэрэглэгч үнэлгээ үлдээнэ.</p>
      </div>
      {reviews.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 rounded bg-muted p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{r.authorName}</span>
                <Stars value={r.rating} />
              </div>
              <span className="text-[13px] text-muted-foreground">Баталгаат худалдан авагч · {formatDate(r.createdAt)}</span>
              {r.body ? <p className="leading-relaxed">{r.body}</p> : null}
              {r.images.length ? (
                <div className="flex gap-2">
                  {r.images.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="" className="size-16 rounded object-cover" />
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">Одоогоор үнэлгээ алга.</p>
      )}
    </section>
  );
}
