import Link from "next/link";
import { PicturePlaceholder } from "@/components/ui/misc";
import { formatMNT } from "@/lib/format";
import { SaleCountdown } from "@/features/sale-events/countdown";
import { productSale } from "@/features/sale-events/types";
import type { Product } from "@/types/domain";

export function ProductCard({ product }: { product: Product }) {
  const colors = product.options.find((o) => o.type === "color")?.values ?? [];
  const hasRange = new Set(product.variants.map((v) => v.price)).size > 1;
  const image = product.images[0];
  const soldOut = product.variants.every((v) => v.available <= 0);
  // Live sale (attached by catalog queries from SQL variant_sale_prices()).
  const sale = productSale(product);
  return (
    <Link href={`/products/${product.slug}`} className="group flex flex-col gap-2">
      <div className="relative">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.url} alt={image.alt ?? product.name} className="aspect-square w-full rounded object-cover" />
        ) : (
          <PicturePlaceholder label="Зураг" className="aspect-square w-full transition-colors group-hover:bg-border" />
        )}
        {soldOut ? (
          <span className="absolute left-2 top-2 rounded bg-background px-2 py-0.5 text-xs font-semibold">Дууссан</span>
        ) : sale && sale.maxPercent > 0 ? (
          <span className="absolute left-2 top-2 rounded bg-danger px-2 py-0.5 text-xs font-semibold text-white">
            −{sale.maxPercent}%
          </span>
        ) : product.kind === "plate" ? (
          <span className="absolute left-2 top-2 rounded bg-foreground px-2 py-0.5 text-xs font-semibold text-background">
            Өөрөө тохируулах
          </span>
        ) : null}
      </div>
      <span className="text-[15px] font-medium leading-snug">{product.name}</span>
      {sale ? (
        <span className="flex flex-col gap-0.5">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[15px] font-bold text-danger">
              {formatMNT(sale.minPrice)}
              {sale.hasRange ? "-с" : ""}
            </span>
            {sale.minBasePrice > sale.minPrice ? (
              <s className="text-[13px] text-muted-foreground">{formatMNT(sale.minBasePrice)}</s>
            ) : null}
          </span>
          <SaleCountdown endsAt={sale.endsAt} className="text-[12px] text-danger" />
        </span>
      ) : (
        <span className="text-[15px] font-bold">
          {formatMNT(product.minPrice)}
          {hasRange ? "-с" : ""}
        </span>
      )}
      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
        {product.ratingCount > 0 ? <span>★ {product.ratingAvg.toFixed(1)}</span> : null}
        {colors.length > 1 ? (
          <span className="flex items-center gap-1" aria-label={`${colors.length} өнгө`}>
            {colors.slice(0, 4).map((c) => (
              <span
                key={c.value}
                className="size-3 rounded-full border border-border-strong"
                style={{ background: c.swatch ?? undefined }}
                aria-hidden
              />
            ))}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
