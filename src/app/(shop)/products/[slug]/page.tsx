import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Accordion } from "@/components/ui/accordion";
import { Container } from "@/components/ui/misc";
import { ProductGrid } from "@/features/catalog/components/product-card";
import { Breadcrumbs } from "@/features/catalog/components/breadcrumbs";
import { ProductPurchase } from "@/features/catalog/components/product-purchase";
import { ReviewList } from "@/features/catalog/components/review-list";
import { categoryHref } from "@/features/catalog/filter";
import { getAllProducts, getProductBySlug, getProductReviews, getRelatedProducts } from "@/features/catalog/queries";
import { PlatePurchase } from "@/features/plate/plate-purchase";
import { env } from "@/lib/env";
import { sanitizeRichText } from "@/lib/sanitize";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getAllProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.shortDescription ?? undefined,
    openGraph: { images: product.images[0] ? [product.images[0].url] : undefined },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [reviews, related] = await Promise.all([getProductReviews(product.id), getRelatedProducts(product)]);

  const details = (
    <Accordion
      defaultOpen="desc"
      items={[
        {
          id: "desc",
          title: "Тайлбар",
          content: product.descriptionHtml ? (
            <div
              className="space-y-3 [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l-2 [&_blockquote]:border-border-strong [&_blockquote]:pl-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_img]:rounded [&_ol]:list-decimal [&_ol]:pl-5 [&_p:empty]:min-h-[1lh] [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: sanitizeRichText(product.descriptionHtml) }}
            />
          ) : (
            <p>{product.shortDescription}</p>
          ),
        },
        ...(product.specs.length
          ? [
              {
                id: "specs",
                title: "Техникийн үзүүлэлт",
                content: (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                    {product.specs.map((s) => (
                      <div key={s.label} className="contents">
                        <dt className="text-muted-foreground">{s.label}</dt>
                        <dd>{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                ),
              },
            ]
          : []),
        {
          id: "delivery",
          title: product.leadTimeDays ? "Хийгдэх хугацаа ба хүргэлт" : "Хүргэлт ба буцаалт",
          content: (
            <div className="space-y-2">
              {product.leadTimeDays ? <p>Захиалга бүрийг тусад нь хийнэ: {product.leadTimeDays} ажлын өдөр.</p> : null}
              <p>Улаанбаатар хот дотор 1–2 хоногт хүргэнэ. Орон нутагт унаанд тавьж өгнө.</p>
              <p>
                {product.isReturnable
                  ? "Хүлээн авснаас хойш 7 хоногийн дотор, хэрэглээгүй бол буцаах боломжтой."
                  : "Хувийн тохиргоотой бараа тул буцаагдахгүй."}
              </p>
            </div>
          ),
        },
      ]}
    />
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription,
    image: product.images.map((i) => i.url),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "MNT",
      lowPrice: product.minPrice,
      highPrice: Math.max(...product.variants.map((v) => v.price)),
      availability: product.variants.some((v) => v.available > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${env.NEXT_PUBLIC_SITE_URL}/products/${product.slug}`,
    },
    ...(product.ratingCount
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.ratingAvg, reviewCount: product.ratingCount } }
      : {}),
  };

  return (
    <Container size="page" className="flex flex-col gap-8 pb-28 pt-6 sm:pb-16 md:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumbs
        items={[
          { href: "/", label: "Нүүр" },
          ...(product.category ? [{ href: categoryHref(product.category.slug), label: product.category.name }] : []),
          { label: product.name },
        ]}
      />
      {product.kind === "plate" ? (
        <PlatePurchase product={product}>{details}</PlatePurchase>
      ) : (
        <ProductPurchase product={product}>{details}</ProductPurchase>
      )}
      <ReviewList product={product} reviews={reviews} />
      {related.length ? (
        <section className="flex flex-col gap-6 pt-6">
          <h2 className="text-[28px] font-semibold">Төстэй бүтээгдэхүүн</h2>
          <ProductGrid products={related} />
        </section>
      ) : null}
    </Container>
  );
}
