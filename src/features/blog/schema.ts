import { z } from "zod";
import { SLUG_RE } from "@/features/admin/catalog-ops/slug";

export const BLOG_PAGE_SIZE = 9;

const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const isSafeImage = (v: string) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//i.test(v);

export const blogStatusSchema = z.enum(["draft", "published"]);
export type BlogStatus = z.infer<typeof blogStatusSchema>;

export const blogPostSchema = z.object({
  id: z.guid().optional(),
  title: z.string().trim().min(1, "Гарчиг оруулна уу").max(200, "200 тэмдэгтээс ихгүй"),
  slug: z.string().trim().min(1, "Slug оруулна уу").max(100, "100 тэмдэгтээс ихгүй").regex(SLUG_RE, "Зөвхөн жижиг латин үсэг, тоо, «-»"),
  excerpt: z.string().trim().max(500, "500 тэмдэгтээс ихгүй"),
  coverUrl: z
    .string()
    .trim()
    .max(1000, "Холбоос хэт урт байна")
    .refine((v) => v === "" || isSafeImage(v), "Зургийн холбоос «https://»-ээр эхэлнэ"),
  bodyHtml: z.string().max(200_000, "Нийтлэл хэт урт байна"),
  status: blogStatusSchema,
  /** "yyyy-MM-ddTHH:mm" in Ulaanbaatar time; empty = now when publishing. */
  publishedAt: z.string().refine((v) => v === "" || LOCAL_RE.test(v), "Огноо буруу байна"),
  seoTitle: z.string().trim().max(200, "200 тэмдэгтээс ихгүй"),
  seoDescription: z.string().trim().max(300, "300 тэмдэгтээс ихгүй"),
  tags: z.array(z.string().trim().min(1).max(40, "Шошго 40 тэмдэгтээс ихгүй")).max(20, "20-оос олон шошго болохгүй"),
});

export type BlogPostInput = z.infer<typeof blogPostSchema>;

export type BlogPostRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_url: string | null;
  body_html: string;
  status: BlogStatus;
  published_at: string | null;
  author_id: string | null;
  seo_title: string | null;
  seo_description: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
};

export type BlogPostCardView = {
  slug: string;
  title: string;
  excerpt: string | null;
  coverUrl: string | null;
  publishedAt: string;
  tags: string[];
};

export type BlogPostView = BlogPostCardView & {
  bodyHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
};

export type BlogDisplayStatus = "draft" | "scheduled" | "published";

export function blogDisplayStatus(p: Pick<BlogPostRow, "status" | "published_at">, now = Date.now()): BlogDisplayStatus {
  if (p.status === "draft") return "draft";
  if (p.published_at && new Date(p.published_at).getTime() > now) return "scheduled";
  return "published";
}

export const BLOG_STATUS_LABEL: Record<BlogDisplayStatus, string> = {
  draft: "Ноорог",
  scheduled: "Товлосон",
  published: "Нийтэлсэн",
};

/** "a, b ,c" -> ["a","b","c"] (deduplicated). */
export function parseTags(input: string): string[] {
  return [...new Set(input.split(",").map((t) => t.trim()).filter(Boolean))];
}

/** Rough reading time for an HTML body (200 words/min). */
export function readingMinutes(html: string): number {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
