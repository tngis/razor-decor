import Link from "next/link";
import { Container } from "@/components/ui/misc";
import { isBlogEnabled } from "@/features/blog/queries";
import type { StoreInfo } from "@/lib/settings";
import type { Category } from "@/types/domain";

export async function SiteFooter({ categories, store }: { categories: Category[]; store: StoreInfo }) {
  const blogEnabled = await isBlogEnabled();
  return (
    <footer className="mt-auto bg-inverse text-inverse-foreground">
      <Container className="grid gap-8 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3">
          <span className="font-display text-[21px] font-bold tracking-[0.06em]">RAZOR DECOR</span>
          <span className="text-sm leading-relaxed text-inverse-muted">Өөрсдийн үйлдвэрт хийсэн төмөр бүтээгдэхүүн</span>
        </div>
        <nav aria-label="Дэлгүүр" className="flex flex-col gap-2.5 text-sm">
          <span className="font-semibold">Дэлгүүр</span>
          {categories.map((c) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className="text-inverse-muted hover:text-inverse-foreground">
              {c.name}
            </Link>
          ))}
          <Link href="/cnc" className="text-inverse-muted hover:text-inverse-foreground">CNC зүсвэр</Link>
          <Link href="/custom-order" className="text-inverse-muted hover:text-inverse-foreground">Захиалгаар хийлгэх</Link>
        </nav>
        <nav aria-label="Тусламж" className="flex flex-col gap-2.5 text-sm">
          <span className="font-semibold">Тусламж</span>
          <Link href="/track" className="text-inverse-muted hover:text-inverse-foreground">Захиалга шалгах</Link>
          <Link href="/help#delivery" className="text-inverse-muted hover:text-inverse-foreground">Хүргэлт, буцаалт</Link>
          <Link href="/help#faq" className="text-inverse-muted hover:text-inverse-foreground">Түгээмэл асуулт</Link>
          {blogEnabled ? <Link href="/blog" className="text-inverse-muted hover:text-inverse-foreground">Блог</Link> : null}
          <Link href="/about" className="text-inverse-muted hover:text-inverse-foreground">Бидний тухай</Link>
        </nav>
        <div className="flex flex-col gap-2.5 text-sm">
          <span className="font-semibold">Холбоо барих</span>
          {store.phone ? (
            <a href={`tel:${store.phone.replace(/\s/g, "")}`} className="text-inverse-muted hover:text-inverse-foreground">{store.phone}</a>
          ) : null}
          {store.email ? (
            <a href={`mailto:${store.email}`} className="text-inverse-muted hover:text-inverse-foreground">{store.email}</a>
          ) : null}
          {store.address ? <span className="text-inverse-muted">{store.address}</span> : null}
          {store.hours ? <span className="text-inverse-muted">{store.hours}</span> : null}
          <Link href="/contact" className="text-inverse-muted hover:text-inverse-foreground">Холбоо барих</Link>
          <span className="text-inverse-muted">Төлбөр: QPay</span>
        </div>
      </Container>
      <Container className="flex flex-wrap justify-between gap-3 border-t border-inverse-border py-6 text-[13px] text-inverse-muted">
        <span>© {new Date().getFullYear()} {store.name}</span>
        <span>
          <Link href="/terms" className="hover:text-inverse-foreground">Үйлчилгээний нөхцөл</Link>
          {" · "}
          <Link href="/privacy" className="hover:text-inverse-foreground">Нууцлал</Link>
        </span>
      </Container>
    </footer>
  );
}
