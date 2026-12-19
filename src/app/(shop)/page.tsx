import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container, PicturePlaceholder } from "@/components/ui/misc";
import { ProductGrid } from "@/features/catalog/components/product-card";
import { getCategories, getFeaturedProducts } from "@/features/catalog/queries";

export const revalidate = 300;

export default async function HomePage() {
  const [categories, featured] = await Promise.all([getCategories(), getFeaturedProducts(8)]);

  return (
    <>
      <section className="bg-inverse text-inverse-foreground">
        <Container className="grid items-center gap-10 py-12 md:grid-cols-2 md:py-16">
          <div className="flex flex-col gap-5">
            <h1 className="text-[40px] font-bold leading-[1.08] sm:text-[52px] lg:text-[61px]">
              Төмөр урлал таны гэр, машинд
            </h1>
            <p className="max-w-[480px] text-lg leading-relaxed text-inverse-muted">
              Өнгө, материал, хэмжээгээ сонгоод захиалаарай. Үйлдвэрээс шууд таны гарт.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="inverse" size="lg" asChild>
                <Link href="/products">Бүтээгдэхүүн үзэх</Link>
              </Button>
              <Button variant="inverse-outline" size="lg" asChild>
                <Link href="/cnc">CNC зүсвэр захиалах</Link>
              </Button>
            </div>
          </div>
          <PicturePlaceholder dark label="Онцлох бүтээгдэхүүний зураг" className="aspect-[4/3] w-full" />
        </Container>
      </section>

      <Container className="pt-14 md:pt-16">
        <h2 className="mb-6 text-[28px] font-semibold md:text-[33px]">Ангилал</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          {categories.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className="group flex flex-col gap-3.5">
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imageUrl} alt="" className="aspect-[3/2] w-full rounded object-cover" />
              ) : (
                <PicturePlaceholder label="Ангиллын зураг" className="aspect-[3/2] w-full group-hover:bg-border" />
              )}
              <span className="flex items-center justify-between text-lg font-semibold">
                {c.name} <ArrowRight className="size-5" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </Container>

      <Container className="pt-14 md:pt-16">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="text-[28px] font-semibold md:text-[33px]">Онцлох бүтээгдэхүүн</h2>
          <Link href="/products" className="text-[15px] font-semibold underline underline-offset-4">
            Бүгдийг үзэх
          </Link>
        </div>
        <ProductGrid products={featured} />
      </Container>

      <section className="mt-16 bg-inverse text-inverse-foreground md:mt-20">
        <Container className="grid md:grid-cols-2">
          <PicturePlaceholder dark label="Үйлдвэрийн зураг: гагнуур, зүсэлт" className="-mx-4 min-h-[280px] rounded-none sm:-mx-8 md:mx-0 md:min-h-[420px]" />
          <div className="flex flex-col justify-center gap-4 py-12 md:pl-14">
            <h2 className="text-[34px] font-semibold leading-tight md:text-[44px]">Үйлдвэрээс шууд таны гарт</h2>
            <p className="max-w-[460px] text-[17px] leading-relaxed text-inverse-muted">
              Дизайнаас эцсийн бүтээгдэхүүн хүртэл бид өөрсдөө хийнэ. Бүтээгдэхүүн бүр өнгө, материал, хэмжээний сонголттой.
            </p>
            <p className="mt-3 border-t border-inverse-border pt-5 text-[15px] text-inverse-muted">
              Худалдан авалт бүрт <strong className="text-inverse-foreground">1% оноо</strong> цуглуулж, дараагийн
              захиалгадаа хасуулна.
            </p>
          </div>
        </Container>
      </section>

      <Container className="py-14 md:py-16">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded bg-muted p-8 md:p-12">
          <div className="max-w-xl">
            <h2 className="text-[28px] font-semibold md:text-[33px]">Өөрийн зургаар CNC зүсвэр хийлгэх</h2>
            <p className="mt-2.5 leading-relaxed text-subtle-foreground">
              Файл эсвэл гар зургаа илгээгээд 1 ажлын өдөрт үнийн санал аваарай. Хашаа, хаалга зэрэг бөөний захиалгыг ч
              хүлээн авна.
            </p>
          </div>
          <Button size="lg" asChild>
            <Link href="/cnc">Үнийн санал авах</Link>
          </Button>
        </div>
      </Container>
    </>
  );
}
