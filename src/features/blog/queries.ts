import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { BLOG_PAGE_SIZE, type BlogPostCardView, type BlogPostRow, type BlogPostView } from "./schema";

const CARD_SELECT = "slug, title, excerpt, cover_url, published_at, tags";

/** `blog` feature flag. Off when the flag row is missing (migration not applied) or Supabase is not configured. */
export const isBlogEnabled = cache(async (): Promise<boolean> => {
  if (!isSupabaseConfigured) return false;
  const { data } = await createPublicClient().from("feature_flags").select("enabled").eq("key", "blog").maybeSingle();
  return Boolean(data?.enabled);
});

function toCard(r: Pick<BlogPostRow, "slug" | "title" | "excerpt" | "cover_url" | "published_at" | "tags">): BlogPostCardView {
  return { slug: r.slug, title: r.title, excerpt: r.excerpt, coverUrl: r.cover_url, publishedAt: r.published_at ?? "", tags: r.tags ?? [] };
}

/**
 * Published posts, newest first. RLS already hides drafts and future-dated posts from the anon
 * client; the explicit filters keep the query correct even if it ever runs with more privileges.
 */
export const getPublishedPosts = cache(async (page: number): Promise<{ posts: BlogPostCardView[]; total: number }> => {
  if (!isSupabaseConfigured) return { posts: [], total: 0 };
  const from = (page - 1) * BLOG_PAGE_SIZE;
  const { data, count, error } = await createPublicClient()
    .from("blog_posts")
    .select(CARD_SELECT, { count: "exact" })
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .range(from, from + BLOG_PAGE_SIZE - 1);
  if (error) return { posts: [], total: 0 };
  return { posts: (data ?? []).map((r) => toCard(r as BlogPostRow)), total: count ?? 0 };
});

export const getPublishedPostBySlug = cache(async (slug: string): Promise<BlogPostView | null> => {
  if (!isSupabaseConfigured) return null;
  const { data } = await createPublicClient()
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  if (!data) return null;
  const r = data as BlogPostRow;
  return { ...toCard(r), bodyHtml: r.body_html, seoTitle: r.seo_title, seoDescription: r.seo_description, updatedAt: r.updated_at };
});

/** Latest other posts for the "more articles" block under an article. */
export const getRecentPosts = cache(async (excludeSlug: string, limit = 3): Promise<BlogPostCardView[]> => {
  if (!isSupabaseConfigured) return [];
  const { data } = await createPublicClient()
    .from("blog_posts")
    .select(CARD_SELECT)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .neq("slug", excludeSlug)
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => toCard(r as BlogPostRow));
});

/** Slugs for generateStaticParams / sitemap. */
export async function getPublishedSlugs(): Promise<{ slug: string; updatedAt: string }[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await createPublicClient()
    .from("blog_posts")
    .select("slug, updated_at")
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(500);
  return (data ?? []).map((r) => ({ slug: r.slug as string, updatedAt: r.updated_at as string }));
}
