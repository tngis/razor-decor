import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { BlogPostRowActions } from "@/features/blog/components/post-row-actions";
import { BLOG_STATUS_LABEL, blogDisplayStatus, type BlogDisplayStatus, type BlogPostRow } from "@/features/blog/schema";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Блог" };

const PAGE_SIZE = 30;

const TONE: Record<BlogDisplayStatus, "success" | "warning" | "neutral"> = {
  published: "success",
  scheduled: "warning",
  draft: "neutral",
};

const FILTERS = [
  { key: "all", label: "Бүгд" },
  { key: "published", label: "Нийтэлсэн" },
  { key: "scheduled", label: "Товлосон" },
  { key: "draft", label: "Ноорог" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export default async function AdminBlogPage({ searchParams }: PageProps<"/admin/blog">) {
  await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const status: FilterKey = FILTERS.some((f) => f.key === sp.status) ? (sp.status as FilterKey) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);
  const nowIso = new Date().toISOString();

  const supabase = await createClient();
  let query = supabase
    .from("blog_posts")
    .select("id, slug, title, cover_url, status, published_at, tags, updated_at", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status === "draft") query = query.eq("status", "draft");
  if (status === "published") query = query.eq("status", "published").lte("published_at", nowIso);
  if (status === "scheduled") query = query.eq("status", "published").gt("published_at", nowIso);
  if (q) query = query.ilike("title", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const { data, count, error } = await query;
  const posts = (data ?? []) as Pick<BlogPostRow, "id" | "slug" | "title" | "cover_url" | "status" | "published_at" | "tags" | "updated_at">[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const href = (p: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged: Record<string, string | number | undefined> = { status: status === "all" ? undefined : status, q: q || undefined, ...p };
    for (const [k, val] of Object.entries(merged)) if (val !== undefined && val !== "" && !(k === "page" && Number(val) === 1)) params.set(k, String(val));
    const s = params.toString();
    return s ? `/admin/blog?${s}` : "/admin/blog";
  };
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const now = Date.now();

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Блог</h1>
          <p className="text-sm text-muted-foreground">Зөвлөгөө, мэдээ, шинэ бүтээгдэхүүний нийтлэлүүд. Дэлгүүрт /blog хуудсанд харагдана.</p>
        </div>
        <Button asChild>
          <Link href="/admin/blog/new">Нийтлэл нэмэх</Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <nav className="flex flex-wrap gap-1" aria-label="Төлөвөөр шүүх">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href({ status: f.key === "all" ? undefined : f.key, page: 1 })}
              className={cn("rounded px-3 py-1.5 text-sm font-semibold", status === f.key ? "bg-foreground text-background" : "bg-muted hover:bg-border")}
              aria-current={status === f.key ? "page" : undefined}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form className="ml-auto flex gap-2" action="/admin/blog">
          {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
          <input
            name="q"
            defaultValue={q}
            placeholder="Гарчгаар хайх"
            aria-label="Гарчгаар хайх"
            className="h-9 w-56 rounded border border-border-strong bg-background px-3 text-sm"
          />
          <Button type="submit" variant="secondary" size="sm">Хайх</Button>
        </form>
      </div>

      {error ? <p className="rounded bg-danger/10 p-3 text-sm text-danger">Ачаалж чадсангүй: {error.message}</p> : null}

      {posts.length ? (
        <ul className="divide-y rounded border">
          {posts.map((p) => {
            const s = blogDisplayStatus(p, now);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-4 p-4">
                {p.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.cover_url} alt="" className="h-16 w-24 shrink-0 rounded object-cover" />
                ) : (
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground">Зураггүй</div>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/blog/${p.id}`} className="font-semibold hover:underline">{p.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge tone={TONE[s]}>{BLOG_STATUS_LABEL[s]}</Badge>
                    {p.published_at && s !== "draft" ? <span>{formatDateTime(p.published_at)}</span> : <span>Засварласан {formatDateTime(p.updated_at)}</span>}
                    <span className="font-mono">/blog/{p.slug}</span>
                    {p.tags.length ? <span>{p.tags.join(", ")}</span> : null}
                  </div>
                </div>
                <BlogPostRowActions id={p.id} status={p.status} />
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title={q || status !== "all" ? "Илэрц алга" : "Нийтлэл алга"}
          description={q || status !== "all" ? "Шүүлтүүрээ өөрчилж үзнэ үү." : "Эхний нийтлэлээ бичээрэй."}
        />
      )}

      {pages > 1 ? (
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label="Хуудаслалт">
          {page > 1 ? <Link href={href({ page: page - 1 })} className="underline">← Өмнөх</Link> : null}
          <span>
            {page} / {pages}
          </span>
          {page < pages ? <Link href={href({ page: page + 1 })} className="underline">Дараах →</Link> : null}
        </nav>
      ) : null}
      <p className="text-xs text-muted-foreground">Цагийг Улаанбаатарын цагаар харуулав. Товлосон нийтлэл тухайн цагаас хойш 5 минутын дотор сайтад гарна.</p>
    </div>
  );
}
