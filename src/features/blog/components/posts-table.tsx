"use client";

import { Ellipsis, ExternalLink, EyeOff, ImageOff, Pencil, Rocket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Badge, type BadgeTone } from "@/features/admin/ui/badge";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DataTable, type Column } from "@/features/admin/ui/data-table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/features/admin/ui/dropdown-menu";
import { offline } from "@/features/admin/ui/offline";
import { RelativeTime } from "@/features/admin/ui/relative-time";
import { formatDateTime } from "@/lib/format";
import { deleteBlogPost, setBlogPostStatus } from "../actions";
import { BLOG_STATUS_LABEL, type BlogDisplayStatus } from "../schema";
import { removeQuestion, unpublishQuestion } from "./post-form";

export type AdminPost = {
  id: string;
  title: string;
  slug: string;
  coverUrl: string | null;
  status: BlogDisplayStatus;
  publishedAt: string | null;
  updatedAt: string;
  tags: string[];
  /** Where customers read it now; null when they cannot. */
  shopUrl: string | null;
};

const TONE: Record<BlogDisplayStatus, BadgeTone> = { published: "success", scheduled: "amber", draft: "neutral" };

export function PostStatusBadge({ status }: { status: BlogDisplayStatus }) {
  return <Badge tone={TONE[status]}>{BLOG_STATUS_LABEL[status]}</Badge>;
}

const href = (p: AdminPost) => `/admin/blog/${p.id}`;

const columns: Column<AdminPost>[] = [
  {
    id: "title",
    header: "Нийтлэл",
    className: "min-w-72",
    cell: (p) => (
      <div className="flex items-center gap-3">
        <Cover url={p.coverUrl} />
        <div className="min-w-0">
          <Link href={href(p)} className="font-medium underline-offset-4 hover:underline">
            {p.title}
          </Link>
          <p className="wrap-anywhere text-xs text-muted-foreground">
            /blog/{p.slug}
            {p.coverUrl ? "" : " · нүүр зураггүй"}
          </p>
        </div>
      </div>
    ),
  },
  { id: "status", header: "Төлөв", cell: (p) => <PostStatusBadge status={p.status} /> },
  { id: "published", header: "Нийтлэх огноо", className: "whitespace-nowrap tabular-nums", cell: (p) => (p.publishedAt ? formatDateTime(p.publishedAt) : <span className="text-muted-foreground">—</span>) },
  { id: "tags", header: "Шошго", className: "text-muted-foreground", cell: (p) => p.tags.join(", ") || "—" },
  {
    id: "updated",
    header: "Зассан",
    className: "whitespace-nowrap text-muted-foreground",
    cell: (p) => <RelativeTime value={p.updatedAt} />,
  },
  { id: "actions", header: "", align: "right", className: "w-px py-1", cell: (p) => <PostMenu post={p} /> },
];

export function PostsTable({ posts }: { posts: AdminPost[] }) {
  return (
    <DataTable
      label="Нийтлэлүүд"
      rows={posts}
      columns={columns}
      rowHref={href}
      renderCard={(p) => (
        <div className="flex items-start gap-3">
          <Cover url={p.coverUrl} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Link href={href(p)} className="wrap-anywhere font-medium">
              {p.title}
            </Link>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
              <PostStatusBadge status={p.status} />
              {p.status !== "draft" && p.publishedAt ? formatDateTime(p.publishedAt) : <RelativeTime value={p.updatedAt} />}
            </p>
          </div>
          <PostMenu post={p} />
        </div>
      )}
    />
  );
}

/** The picture of an article, or a sign that it has none: the shop shows a plain card then. */
function Cover({ url }: { url: string | null }) {
  return (
    <span className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary text-muted-foreground">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <ImageOff className="size-4" aria-hidden />
      )}
    </span>
  );
}

function PostMenu({ post: p }: { post: AdminPost }) {
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();

  const run = (work: () => Promise<{ ok: true } | { error: string }>, done: string) =>
    start(async () => {
      const r = await work().catch(offline);
      if ("error" in r) toast.error(r.error);
      else toast.success(done);
    });

  async function publish() {
    const later = p.publishedAt && Date.parse(p.publishedAt) > Date.now() ? formatDateTime(p.publishedAt) : null;
    const ok = await confirm({
      title: "Нийтлэлийг нийтлэх үү?",
      description: later ? `«${p.title}» ${later}-д сайтад өөрөө гарна.` : `«${p.title}» сайтад шууд гарна.`,
      confirmLabel: later ? "Товлох" : "Нийтлэх",
    });
    if (ok) run(() => setBlogPostStatus(p.id, "published"), later ? "Нийтлэлийг товлолоо." : "Нийтлэгдлээ.");
  }

  async function unpublish() {
    if (p.status === "scheduled" || (await confirm(unpublishQuestion(p.title)))) run(() => setBlogPostStatus(p.id, "draft"), "Ноорог болголоо.");
  }

  async function remove() {
    if (await confirm(removeQuestion(p.title))) run(() => deleteBlogPost(p.id), "Нийтлэлийг устгалаа.");
  }

  return (
    <>
      {confirmDialog}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" loading={pending} aria-label={`${p.title}: үйлдлүүд`} className="shrink-0 max-md:-mr-2 max-md:-mt-2 max-md:size-11">
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={href(p)}>
              <Pencil />
              Засах
            </Link>
          </DropdownMenuItem>
          {p.shopUrl ? (
            <DropdownMenuItem asChild>
              <a href={p.shopUrl} target="_blank" rel="noreferrer">
                <ExternalLink />
                Сайтад харах
              </a>
            </DropdownMenuItem>
          ) : null}
          {p.status === "draft" ? (
            <DropdownMenuItem onSelect={() => void publish()}>
              <Rocket />
              Нийтлэх
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => void unpublish()}>
              <EyeOff />
              Ноорог болгох
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => void remove()} className="text-danger [&_svg]:text-danger">
            <Trash2 />
            Устгах
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
