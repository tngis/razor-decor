import { ExternalLink, Newspaper, Plus } from "lucide-react";
import Link from "next/link";
import { firstParam } from "@/features/admin/finance/range";
import { likeTerm } from "@/features/admin/like-term";
import { Button } from "@/features/admin/ui/button";
import { Card } from "@/features/admin/ui/card";
import { EmptyState } from "@/features/admin/ui/empty-state";
import { FilterChip, FilterPanel } from "@/features/admin/ui/filter-chip";
import { FilterSegment } from "@/features/admin/ui/filter-segment";
import { PageHeader } from "@/features/admin/ui/page-header";
import { Pager, leaveEmptyPage, makeHref } from "@/features/admin/ui/pager";
import { SearchField } from "@/features/admin/ui/search-field";
import { SwitchedOff } from "@/features/admin/ui/switched-off";
import { PostsTable, type AdminPost } from "@/features/blog/components/posts-table";
import { isBlogEnabled } from "@/features/blog/queries";
import { BLOG_STATUS_LABEL, blogDisplayStatus, type BlogDisplayStatus, type BlogPostRow } from "@/features/blog/schema";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Блог" };

const PER_PAGE = 30;
const STATUSES: BlogDisplayStatus[] = ["published", "scheduled", "draft"];

type ListRow = Pick<BlogPostRow, "id" | "slug" | "title" | "cover_url" | "status" | "published_at" | "tags" | "updated_at">;

export default async function AdminBlogPage({ searchParams }: PageProps<"/admin/blog">) {
  const profile = await requireRole(["operator", "super_admin"]);
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const q = (firstParam(sp.q) ?? "").trim().slice(0, 60);
  const like = likeTerm(q);
  const page = Math.max(0, (Number.parseInt(firstParam(sp.page) ?? "", 10) || 1) - 1);
  // eslint-disable-next-line react-hooks/purity -- request-time status for a dynamic admin page
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const db = await createClient();
  let query = db
    .from("blog_posts")
    .select("id, slug, title, cover_url, status, published_at, tags, updated_at", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1);
  if (status === "draft") query = query.eq("status", "draft");
  if (status === "published") query = query.eq("status", "published").lte("published_at", nowIso);
  if (status === "scheduled") query = query.eq("status", "published").gt("published_at", nowIso);
  if (like) query = query.ilike("title", `%${like}%`);
  const [{ data, count, error }, enabled] = await Promise.all([query, isBlogEnabled()]);
  const href = makeHref("/admin/blog", { status, q });
  leaveEmptyPage(page, data ?? [], error, href());
  if (error) console.error("AdminBlogPage", error);

  const posts = ((data ?? []) as ListRow[]).map((p): AdminPost => {
    const shown = blogDisplayStatus(p, now);
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      coverUrl: p.cover_url,
      status: shown,
      publishedAt: p.published_at,
      updatedAt: p.updated_at,
      tags: p.tags ?? [],
      shopUrl: enabled && shown === "published" ? `/blog/${p.slug}` : null,
    };
  });
  const filtered = !!status || !!q;

  const add = (
    <Button size="sm" asChild>
      <Link href="/admin/blog/new">
        <Plus />
        Нийтлэл нэмэх
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Блог"
        count={count ?? undefined}
        description="Зөвлөгөө, мэдээ, шинэ бүтээгдэхүүний нийтлэлүүд."
        tip="Огноо нь ирээдүйд байгаа нийтлэл тэр цагтаа өөрөө гарна (5 минут хүртэл хоцорч болно). Цаг нь Улаанбаатарынх."
        actions={
          <>
            {enabled ? (
              <Button variant="secondary" size="sm" asChild>
                <a href="/blog" target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden />
                  Сайтад харах
                </a>
              </Button>
            ) : null}
            {posts.length || filtered ? add : null}
          </>
        }
      />

      {!enabled ? (
        <SwitchedOff role={profile.role}>Блог унтраалттай байна: нийтэлсэн ч дэлгүүрт харагдахгүй.</SwitchedOff>
      ) : null}

      <FilterPanel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterSegment label="Төлвөөр шүүх">
            <FilterChip variant="segment" label="Бүгд" href={href({ status: "" })} active={!status} />
            {STATUSES.map((s) => (
              <FilterChip key={s} variant="segment" label={BLOG_STATUS_LABEL[s]} href={href({ status: s })} active={status === s} />
            ))}
          </FilterSegment>
          <SearchField label="Нийтлэл хайх: гарчиг" placeholder="Гарчгаар хайх" />
        </div>
      </FilterPanel>

      {error ? (
        <Card role="alert" className="p-5 text-sm text-danger">
          Нийтлэлүүдийг уншиж чадсангүй. Хуудсаа шинэчилнэ үү.
        </Card>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={filtered ? "Тохирох нийтлэл алга" : "Нийтлэл хараахан алга"}
          description={filtered ? "Шүүлтүүрээ өөрчилж эсвэл цэвэрлээд дахин үзнэ үү." : "Гарчиг, зургаа оруулаад ноорог болгож хадгална. Бэлэн болмогц нийтэлнэ."}
          action={
            filtered ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href="/admin/blog">Бүх нийтлэл харах</Link>
              </Button>
            ) : (
              add
            )
          }
        />
      ) : (
        <>
          <PostsTable posts={posts} />
          <Pager page={page} perPage={PER_PAGE} total={count ?? 0} href={(p) => href({ page: p > 0 ? String(p + 1) : "" })} />
        </>
      )}
    </div>
  );
}
