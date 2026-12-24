import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { Button } from "@/components/ui/button";
import { Container, PicturePlaceholder } from "@/components/ui/misc";
import { HOME_BLOCK_META, type HomeSection } from "@/features/admin/content/home-sections";
import { HeroCards } from "@/features/admin/content/hero-cards";
import { ProductGrid } from "@/features/catalog/components/product-card";
import { categoryHref } from "@/features/catalog/filter";
import {
  getBestSellers,
  getCategories,
  getCategoryProducts,
  getFeaturedProducts,
  getHeroSlides,
  getHomeSections,
  getNewArrivals,
} from "@/features/catalog/queries";
import { getFlags } from "@/lib/flags";
import type { Category, Product } from "@/types/domain";

export const revalidate = 300;

export default async function HomePage() {
  const [categories, slides, sections, flags] = await Promise.all([getCategories(), getHeroSlides(), getHomeSections(), getFlags()]);

  const blocks = await Promise.all(
    sections
      .filter((s) => s.enabled)
      .map(async (s, i) => ({ key: `${s.type}-${s.categoryId ?? ""}-${i}`, node: await renderBlock(s, categories, flags.cnc_orders) })),
  );

  return (
    <>
      <Container className="pt-4 md:pt-6">
        <HeroCards slides={slides} cncEnabled={flags.cnc_orders} />
      </Container>
      {blocks.map((b) => <Fragment key={b.key}>{b.node}</Fragment>)}
      <div className="pb-14 md:pb-16" />
    </>
  );
}

async function renderBlock(s: HomeSection, categories: Category[], cncEnabled: boolean): Promise<React.ReactNode> {
  const meta = HOME_BLOCK_META[s.type];
  const title = s.title || meta.defaultTitle;
  const limit = s.limit ?? meta.defaultLimit ?? 8;
  switch (s.type) {
    case "categories":
      return categories.length ? <CategoriesBlock title={title} categories={categories} /> : null;
    case "featured":
      return <ProductsBlock title={title} products={await getFeaturedProducts(limit)} href="/products" />;
    case "new_arrivals":
      return <ProductsBlock title={title} products={await getNewArrivals(limit)} href="/products" />;
    case "best_sellers":
      return <ProductsBlock title={title} products={await getBestSellers(limit)} href="/products" />;
    case "category_products": {
      const cat = categories.find((c) => c.id === s.categoryId);
      if (!cat) return null;
      return <ProductsBlock title={s.title || cat.name} products={await getCategoryProducts(cat.slug, limit)} href={categoryHref(cat.slug)} />;
    }
    case "factory_banner":
      return <FactoryBanner title={title} />;
    case "cnc_promo":
      return cncEnabled ? <CncPromo title={title} /> : null;
  }
}

function CategoriesBlock({ title, categories }: { title: string; categories: Category[] }) {
  return (
    <Container className="pt-8 md:pt-10">
      <h2 className="mb-4 text-[28px] font-semibold md:mb-5 md:text-[33px]">{title}</h2>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0">
        {categories.map((c) => (
          <Link key={c.slug} href={categoryHref(c.slug)} className="group flex w-[72%] shrink-0 snap-start flex-col gap-3 sm:w-auto sm:gap-3.5">
            {c.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.imageUrl} alt="" className="aspect-[2/1] w-full rounded object-cover" />
            ) : (
              <PicturePlaceholder label="Ангиллын зураг" className="aspect-[2/1] w-full group-hover:bg-border" />
            )}
            <span className="flex items-center justify-between text-base font-semibold sm:text-lg">
              {c.name} <ArrowRight className="size-5" aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </Container>
  );
}

function ProductsBlock({ title, products, href }: { title: string; products: Product[]; href: string }) {
  if (!products.length) return null;
  return (
    <Container className="pt-14 md:pt-16">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="text-[28px] font-semibold md:text-[33px]">{title}</h2>
        <Link href={href} className="text-[15px] font-semibold underline underline-offset-4">
          Бүгдийг үзэх
        </Link>
      </div>
      <ProductGrid products={products} />
    </Container>
  );
}

function FactoryBanner({ title }: { title: string }) {
  return (
    <section className="mt-16 bg-muted md:mt-20">
      <Container className="grid md:grid-cols-2">
        {/* Molten steel, until there is a photo of the workshop. The gradient is the same steel standing still. */}
        <div className="relative isolate -mx-4 min-h-[280px] overflow-hidden bg-[linear-gradient(112deg,#0b0b0b,#4a4a48_29%,#e8e8e6_31%,#5c5c5b_41%,#0a0a0a_44%,#2b2522_56%,#c9793f_57%,#0c0b0a_62%,#262b30_74%,#6fb0dd_75%,#0b0c0d_84%,#3a3a39)] md:mx-0 md:min-h-[420px]" aria-hidden>
          <LiquidMetal kind="pool" />
        </div>
        <div className="flex flex-col justify-center gap-4 py-12 md:pl-14">
          <h2 className="text-[34px] font-semibold leading-tight md:text-[44px]">{title}</h2>
          <p className="max-w-[460px] text-[17px] leading-relaxed text-muted-foreground">
            Дизайнаас эцсийн бүтээгдэхүүн хүртэл бид өөрсдөө хийнэ. Бүтээгдэхүүн бүр өнгө, материал, хэмжээний сонголттой.
          </p>
          <p className="mt-3 border-t border-border-strong pt-5 text-[15px] text-muted-foreground">
            Худалдан авалт бүрт <strong className="text-foreground">1% оноо</strong> цуглуулж, дараагийн
            захиалгадаа хасуулна.
          </p>
        </div>
      </Container>
    </section>
  );
}

function CncPromo({ title }: { title: string }) {
  return (
    <Container className="pt-14 md:pt-16">
      <div className="flex flex-wrap items-center justify-between gap-6 rounded bg-muted p-6 sm:p-8 md:p-12">
        <div className="max-w-xl">
          <h2 className="text-[28px] font-semibold md:text-[33px]">{title}</h2>
          <p className="mt-2.5 leading-relaxed text-subtle-foreground">
            Файл эсвэл гар зургаа илгээгээд 1 ажлын өдөрт үнийн санал аваарай. Хашаа, хаалга зэрэг бөөний захиалгыг ч
            хүлээн авна.
          </p>
        </div>
        <Button size="lg" asChild className="w-full sm:w-auto">
          <Link href="/cnc">Үнийн санал авах</Link>
        </Button>
      </div>
    </Container>
  );
}
