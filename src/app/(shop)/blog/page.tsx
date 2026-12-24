import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { Container, EmptyState } from "@/components/ui/misc";
import { BlogPostCard } from "@/features/blog/components/post-card";
import { getPublishedPosts, isBlogEnabled } from "@/features/blog/queries";
import { BLOG_PAGE_SIZE } from "@/features/blog/schema";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Блог",
  description: "Razor Decor: төмөр урлал, машины аксессуар, арчилгааны зөвлөгөө, шинэ бүтээгдэхүүний мэдээ.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage({ searchParams }: PageProps<"/blog">) {
  if (!(await isBlogEnabled())) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);
  const { posts, total } = await getPublishedPosts(page);
  const pages = Math.max(1, Math.ceil(total / BLOG_PAGE_SIZE));
  if (page > pages) notFound();

  return (
    <Container size="page" className="flex flex-col gap-10 py-10 md:py-14">
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-[34px] font-bold md:text-[44px]">Блог</h1>
        <p className="text-lg text-muted-foreground">Төмөр урлал, машины чимэглэл, арчилгааны зөвлөгөө болон манай үйлдвэрийн шинэ мэдээ.</p>
      </header>

      {posts.length ? (
        <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <BlogPostCard key={p.slug} post={p} />
          ))}
        </div>
      ) : (
        <EmptyState title="Нийтлэл удахгүй" description="Одоогоор нийтлэл алга байна. Тун удахгүй шинэ зүйл хуваалцана." action={<Link href="/products" className="underline">Бараа үзэх</Link>} />
      )}

      {pages > 1 ? (
        <nav className="flex items-center justify-center gap-2 text-[15px]" aria-label="Хуудаслалт">
          {page > 1 ? (
            <Link href={page === 2 ? "/blog" : `/blog?page=${page - 1}`} className="rounded px-3 py-2 hover:bg-muted" rel="prev">
              ← Өмнөх
            </Link>
          ) : null}
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={n === 1 ? "/blog" : `/blog?page=${n}`}
              aria-current={n === page ? "page" : undefined}
              className={n === page ? "relative isolate rounded btn-silver px-3 py-2 font-semibold" : "rounded px-3 py-2 hover:bg-muted"}
            >
              {n === page ? <LiquidMetal /> : null}
              {n}
            </Link>
          ))}
          {page < pages ? (
            <Link href={`/blog?page=${page + 1}`} className="rounded px-3 py-2 hover:bg-muted" rel="next">
              Дараах →
            </Link>
          ) : null}
        </nav>
      ) : null}
    </Container>
  );
}
