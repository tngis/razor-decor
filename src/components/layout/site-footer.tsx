import Link from "next/link";
import { Container } from "@/components/ui/misc";
import { Wordmark } from "./logo";
import { isBlogEnabled } from "@/features/blog/queries";
import { categoryHref } from "@/features/catalog/filter";
import type { StoreInfo } from "@/lib/settings";
import type { Category } from "@/types/domain";

export async function SiteFooter({ categories, store }: { categories: Category[]; store: StoreInfo }) {
  const blogEnabled = await isBlogEnabled();
  return (
    <footer className="mt-auto bg-muted">
      <Container className="grid gap-8 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3">
          <Wordmark className="self-start font-display text-[21px] font-bold tracking-[0.06em]" />
          <span className="text-sm leading-relaxed text-muted-foreground">Өөрсдийн үйлдвэрт хийсэн төмөр бүтээгдэхүүн</span>
        </div>
        <nav aria-label="Дэлгүүр" className="flex flex-col gap-2.5 text-sm">
          <span className="font-semibold">Дэлгүүр</span>
          {categories.map((c) => (
            <Link key={c.slug} href={categoryHref(c.slug)} className="text-muted-foreground hover:text-foreground">
              {c.name}
            </Link>
          ))}
          <Link href="/cnc" className="text-muted-foreground hover:text-foreground">CNC зүсвэр</Link>
          <Link href="/custom-order" className="text-muted-foreground hover:text-foreground">Захиалгаар хийлгэх</Link>
        </nav>
        <nav aria-label="Тусламж" className="flex flex-col gap-2.5 text-sm">
          <span className="font-semibold">Тусламж</span>
          <Link href="/track" className="text-muted-foreground hover:text-foreground">Захиалга шалгах</Link>
          <Link href="/help#delivery" className="text-muted-foreground hover:text-foreground">Хүргэлт, буцаалт</Link>
          <Link href="/help#faq" className="text-muted-foreground hover:text-foreground">Түгээмэл асуулт</Link>
          {blogEnabled ? <Link href="/blog" className="text-muted-foreground hover:text-foreground">Блог</Link> : null}
          <Link href="/about" className="text-muted-foreground hover:text-foreground">Бидний тухай</Link>
        </nav>
        <div className="flex flex-col gap-2.5 text-sm">
          <span className="font-semibold">Холбоо барих</span>
          {store.phone ? (
            <a href={`tel:${store.phone.replace(/\s/g, "")}`} className="text-muted-foreground hover:text-foreground">{store.phone}</a>
          ) : null}
          {store.email ? (
            <a href={`mailto:${store.email}`} className="text-muted-foreground hover:text-foreground">{store.email}</a>
          ) : null}
          {store.address ? <span className="text-muted-foreground">{store.address}</span> : null}
          {store.hours ? <span className="text-muted-foreground">{store.hours}</span> : null}
          <Link href="/contact" className="text-muted-foreground hover:text-foreground">Холбоо барих</Link>
          <span className="text-muted-foreground">Төлбөр: QPay</span>
        </div>
      </Container>
      <Container className="flex flex-wrap justify-between gap-3 border-t border-border-strong py-6 text-[13px] text-muted-foreground">
        <span>© {new Date().getFullYear()} {store.name}</span>
        <span>
          <Link href="/terms" className="hover:text-foreground">Үйлчилгээний нөхцөл</Link>
          {" · "}
          <Link href="/privacy" className="hover:text-foreground">Нууцлал</Link>
        </span>
      </Container>
    </footer>
  );
}
