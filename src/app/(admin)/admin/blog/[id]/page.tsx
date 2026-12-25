import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { toUbInput } from "@/features/admin/content/schemas";
import { BackLink } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { PageHeader } from "@/features/admin/ui/page-header";
import { BlogPostForm } from "@/features/blog/components/post-form";
import { PostStatusBadge } from "@/features/blog/components/posts-table";
import { isBlogEnabled } from "@/features/blog/queries";
import { blogDisplayStatus, type BlogPostRow } from "@/features/blog/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const getPost = cache(async (id: string) => {
  await requireRole(["operator", "super_admin"]);
  if (!z.guid().safeParse(id).success) return null;
  const db = await createClient();
  const { data, error } = await db.from("blog_posts").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as BlogPostRow | null;
});

export async function generateMetadata({ params }: PageProps<"/admin/blog/[id]">): Promise<Metadata> {
  const p = await getPost((await params).id);
  return { title: p ? `${p.title} · Блог` : "Нийтлэл олдсонгүй" };
}

export default async function EditBlogPostPage({ params }: PageProps<"/admin/blog/[id]">) {
  const [p, enabled] = await Promise.all([getPost((await params).id), isBlogEnabled()]);
  if (!p) notFound();
  // eslint-disable-next-line react-hooks/purity -- the time of this request
  const now = Date.now();
  const status = blogDisplayStatus(p, now);
  return (
    <div className="space-y-6">
      <BackLink href="/admin/blog">Блог</BackLink>
      <PageHeader
        title="Нийтлэл засах"
        badge={<PostStatusBadge status={status} />}
        description={p.title}
        actions={
          enabled && status === "published" ? (
            <Button variant="secondary" size="sm" asChild>
              <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> Сайтад харах
              </a>
            </Button>
          ) : null
        }
      />
      <BlogPostForm
        serverNow={now}
        initial={{
          id: p.id,
          title: p.title,
          slug: p.slug,
          excerpt: p.excerpt ?? "",
          coverUrl: p.cover_url ?? "",
          bodyHtml: p.body_html,
          status: p.status,
          publishedAt: toUbInput(p.published_at),
          seoTitle: p.seo_title ?? "",
          seoDescription: p.seo_description ?? "",
          tags: p.tags ?? [],
        }}
      />
    </div>
  );
}
