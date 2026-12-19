import Link from "next/link";
import { PicturePlaceholder } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import type { BlogPostCardView } from "../schema";

export function BlogPostCard({ post }: { post: BlogPostCardView }) {
  return (
    <article className="group flex flex-col gap-3">
      <Link href={`/blog/${post.slug}`} className="block overflow-hidden rounded" tabIndex={-1} aria-hidden>
        {post.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.coverUrl} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : (
          <PicturePlaceholder label="RAZOR DECOR" className="aspect-[16/10] w-full" />
        )}
      </Link>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          {post.tags.slice(0, 2).map((t) => (
            <span key={t}>· {t}</span>
          ))}
        </div>
        <h2 className="text-xl font-semibold leading-snug">
          <Link href={`/blog/${post.slug}`} className="hover:underline">{post.title}</Link>
        </h2>
        {post.excerpt ? <p className="line-clamp-3 text-[15px] text-muted-foreground">{post.excerpt}</p> : null}
      </div>
    </article>
  );
}
