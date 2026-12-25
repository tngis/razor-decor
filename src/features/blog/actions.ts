"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fromUbInput, toUbInput } from "@/features/admin/content/schemas";
import { requireRole } from "@/lib/auth";
import { sanitizeRichText } from "@/lib/sanitize";
import { createClient } from "@/lib/supabase/server";
import { blogPostSchema, blogStatusSchema } from "./schema";

type Result = { ok: true } | { error: string };

const idSchema = z.guid();
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Буруу утга";
const STORAGE_PREFIX = "/storage/v1/object/public/product-images/";

/** Every article, not only the one that changed: each shows the newest of the others under its text. */
function revalidateBlog() {
  revalidatePath("/blog");
  revalidatePath("/(shop)/blog/[slug]", "page");
  revalidatePath("/admin/blog");
}

type Saved = {
  ok: true;
  id: string;
  /** As the form holds it: a post published without a date has got one. */
  publishedAt: string;
};

export async function saveBlogPost(input: unknown): Promise<Saved | { error: string; field?: "slug" }> {
  const profile = await requireRole(["operator", "super_admin"]);
  const parsed = blogPostSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;

  let publishedAt = fromUbInput(v.publishedAt);
  if (v.status === "published" && !publishedAt) publishedAt = new Date().toISOString();

  const row = {
    title: v.title,
    slug: v.slug,
    excerpt: v.excerpt || null,
    cover_url: v.coverUrl || null,
    body_html: sanitizeRichText(v.bodyHtml),
    status: v.status,
    published_at: publishedAt,
    seo_title: v.seoTitle || null,
    seo_description: v.seoDescription || null,
    tags: [...new Set(v.tags)],
  };

  const supabase = await createClient();
  const saved = (id: string): Saved => ({ ok: true, id, publishedAt: toUbInput(publishedAt) });
  const failed = (e: { code?: string; message: string }) =>
    e.code === "23505" ? { error: "Энэ хаяг өөр нийтлэлд ашиглагдсан байна", field: "slug" as const } : { error: e.message };

  if (v.id) {
    const { data: found, error } = await supabase.from("blog_posts").update(row).eq("id", v.id).select("id").maybeSingle();
    if (error) return failed(error);
    if (!found) return { error: "Нийтлэл олдсонгүй" };
    revalidateBlog();
    revalidatePath(`/admin/blog/${v.id}`);
    return saved(v.id);
  }

  const { data, error } = await supabase
    .from("blog_posts")
    .insert({ ...row, author_id: profile.id })
    .select("id")
    .single();
  if (error || !data) return error ? failed(error) : { error: "Хадгалж чадсангүй" };
  revalidateBlog();
  return saved(data.id as string);
}

export async function setBlogPostStatus(id: string, status: unknown): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  const s = blogStatusSchema.safeParse(status);
  if (!idSchema.safeParse(id).success || !s.success) return { error: "Буруу утга" };
  const supabase = await createClient();
  const { data: prev } = await supabase.from("blog_posts").select("published_at").eq("id", id).maybeSingle();
  if (!prev) return { error: "Нийтлэл олдсонгүй" };
  const patch: { status: string; published_at?: string } = { status: s.data };
  if (s.data === "published" && !prev.published_at) patch.published_at = new Date().toISOString();
  const { error } = await supabase.from("blog_posts").update(patch).eq("id", id);
  if (error) return { error: error.message };
  revalidateBlog();
  return { ok: true };
}

export async function deleteBlogPost(id: string): Promise<Result> {
  await requireRole(["operator", "super_admin"]);
  if (!idSchema.safeParse(id).success) return { error: "Буруу ID" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("blog_posts").delete().eq("id", id).select("cover_url").maybeSingle();
  if (error) return { error: error.message };
  // Remove the uploaded cover if it was ours and nothing else uses it (best effort).
  const url = (data?.cover_url as string | null) ?? "";
  const at = url.indexOf(STORAGE_PREFIX);
  if (at >= 0) {
    const path = decodeURIComponent(url.slice(at + STORAGE_PREFIX.length));
    if (path.startsWith("blog/")) {
      const { count } = await supabase.from("blog_posts").select("id", { count: "exact", head: true }).eq("cover_url", url);
      if (!count) await supabase.storage.from("product-images").remove([path]);
    }
  }
  revalidateBlog();
  return { ok: true };
}
