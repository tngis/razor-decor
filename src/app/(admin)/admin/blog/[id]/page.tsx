import { notFound } from "next/navigation";
import { z } from "zod";
import { toUbInput } from "@/features/admin/content/schemas";
import { BlogPostForm } from "@/features/blog/components/post-form";
import type { BlogPostRow } from "@/features/blog/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Нийтлэл засах · Блог" };

export default async function EditBlogPostPage({ params }: PageProps<"/admin/blog/[id]">) {
  await requireRole(["operator", "super_admin"]);
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("blog_posts").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as BlogPostRow;
  return (
    <div className="flex max-w-7xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Нийтлэл засах</h1>
      <BlogPostForm
        key={p.updated_at}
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
