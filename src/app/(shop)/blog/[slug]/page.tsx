import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/misc";
import { BlogPostCard } from "@/features/blog/components/post-card";
import { RichText } from "@/features/blog/components/rich-text";
import { getPublishedPostBySlug, getPublishedSlugs, getRecentPosts, isBlogEnabled } from "@/features/blog/queries";
import { readingMinutes } from "@/features/blog/schema";
import { Breadcrumbs } from "@/features/catalog/components/breadcrumbs";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { sanitizeRichText } from "@/lib/sanitize";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getPublishedSlugs()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  if (!(await isBlogEnabled())) return {};
  const post = await getPublishedPostBySlug((await params).slug);
  if (!post) return {};
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt || undefined;
  return {
    title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      tags: post.tags,
      images: post.coverUrl ? [post.coverUrl] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  if (!(await isBlogEnabled())) notFound();
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();
  const recent = await getRecentPosts(post.slug);
  const body = sanitizeRichText(post.bodyHtml);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seoDescription || post.excerpt || undefined,
    image: post.coverUrl ? [post.coverUrl] : undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    keywords: post.tags.length ? post.tags.join(", ") : undefined,
    mainEntityOfPage: `${env.NEXT_PUBLIC_SITE_URL}/blog/${post.slug}`,
    publisher: { "@type": "Organization", name: "Razor Decor" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article>
        <Container className="flex max-w-3xl flex-col gap-6 py-10 md:py-14">
          <Breadcrumbs items={[{ href: "/", label: "Нүүр" }, { href: "/blog", label: "Блог" }, { label: post.title }]} />
          <header className="flex flex-col gap-4">
            <h1 className="text-[32px] font-bold leading-tight md:text-[44px]">{post.title}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
              <span aria-hidden>·</span>
              <span>{readingMinutes(body)} мин унших</span>
              {post.tags.map((t) => (
                <span key={t} className="rounded bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">{t}</span>
              ))}
            </div>
            {post.excerpt ? <p className="text-lg text-muted-foreground">{post.excerpt}</p> : null}
          </header>
          {post.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.coverUrl} alt="" className="aspect-[16/9] w-full rounded object-cover" />
          ) : null}
          <RichText html={body} />
        </Container>
      </article>

      {recent.length ? (
        <section className="border-t bg-muted/40">
          <Container size="page" className="flex flex-col gap-8 py-12">
            <h2 className="text-2xl font-semibold">Бусад нийтлэл</h2>
            <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((p) => (
                <BlogPostCard key={p.slug} post={p} />
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  );
}
