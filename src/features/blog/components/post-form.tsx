"use client";

import { ChevronDown, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { slugify } from "@/features/admin/catalog-ops/slug";
import { fromUbInput } from "@/features/admin/content/schemas";
import { useLeaveTo } from "@/features/admin/ui/back-link";
import { Button } from "@/features/admin/ui/button";
import { Card, FormCard } from "@/features/admin/ui/card";
import { useConfirm } from "@/features/admin/ui/confirm";
import { DateTimePicker } from "@/features/admin/ui/date-time-picker";
import { FormActionBar, focusInvalid, useLeaveGuard } from "@/features/admin/ui/form-parts";
import { ImageField } from "@/features/admin/ui/image-field";
import { Field, Input, Textarea } from "@/features/admin/ui/input";
import { offline } from "@/features/admin/ui/offline";
import { RichTextField } from "@/features/admin/ui/rich-text-field";
import { uploadImage } from "@/features/admin/upload-image";
import { deleteBlogPost, saveBlogPost } from "../actions";
import { blogDisplayStatus, blogPostSchema, parseTags, type BlogDisplayStatus, type BlogPostInput, type BlogStatus } from "../schema";

const LIST = "/admin/blog";

/** What is typed; whether it is published is not typed but pressed. */
type Draft = Omit<BlogPostInput, "tags" | "status"> & { tags: string };

const STATUS_HINT: Record<BlogDisplayStatus, string> = {
  draft: "Ноорог: зөвхөн энд харагдана",
  scheduled: "Товлосон: огноо нь болохоор сайтад гарна",
  published: "Нийтэлсэн: сайтад харагдаж байна",
};

const statusOf = (status: BlogStatus, publishedAt: string, now: number) => blogDisplayStatus({ status, published_at: fromUbInput(publishedAt) }, now);

export const unpublishQuestion = (title: string) => ({
  title: "Нийтлэлийг ноорог болгох уу?",
  description: `«${title}» сайтаас шууд алга болно. Дараа нь дахин нийтэлж болно.`,
  confirmLabel: "Ноорог болгох",
  destructive: true,
});

export const removeQuestion = (title: string) => ({
  title: "Энэ нийтлэлийг устгах уу?",
  description: `«${title}» устаж, сайтаас алга болно. Сэргээх боломжгүй.`,
  confirmLabel: "Устгах",
  destructive: true,
});

/** One article: the text on the left as it is read, everything about it on the right. */
export function BlogPostForm({ initial, serverNow }: { initial: BlogPostInput; serverNow: number }) {
  const router = useRouter();
  const leaveTo = useLeaveTo(LIST);
  const [confirm, confirmDialog] = useConfirm();
  const [v, setV] = useState<Draft>(() => {
    const { id, title, slug, excerpt, coverUrl, bodyHtml, publishedAt, seoTitle, seoDescription, tags } = initial;
    return { id, title, slug, excerpt, coverUrl, bodyHtml, publishedAt, seoTitle, seoDescription, tags: tags.join(", ") };
  });
  const [saved, setSaved] = useState(v);
  const [status, setStatus] = useState(initial.status);
  const [now, setNow] = useState(serverNow);
  const [errors, setErrors] = useState<Partial<Record<keyof BlogPostInput, string>>>({});
  // A new post's address follows its title until it is written by hand; a saved one keeps its address.
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [uploading, setUploading] = useState({ cover: false, body: false });
  const [busy, setBusy] = useState<BlogStatus | "delete" | null>(null);

  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const leaveDialog = useLeaveGuard(dirty);
  const published = status === "published";
  const shown = statusOf(status, saved.publishedAt, now);
  const waiting = busy !== null || uploading.cover || uploading.body;

  const set = <K extends keyof Draft>(k: K, value: Draft[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function save(next: BlogStatus) {
    const draft = { ...v, slug: slugify(v.slug) };
    const parsed = blogPostSchema.safeParse({ ...draft, status: next, tags: parseTags(v.tags) });
    if (!parsed.success) {
      const wrong: typeof errors = {};
      for (const issue of parsed.error.issues) wrong[issue.path[0] as keyof BlogPostInput] ??= issue.message;
      setErrors(wrong);
      return focusInvalid();
    }
    if (shown === "published" && next === "draft" && !(await confirm(unpublishQuestion(saved.title)))) return;
    setBusy(next);
    const r = await saveBlogPost(parsed.data).catch(offline);
    if ("error" in r) {
      setBusy(null);
      if (!("field" in r) || !r.field) return void toast.error(r.error);
      setErrors({ [r.field]: r.error });
      return focusInvalid();
    }
    const at = Date.now();
    toast.success(
      next === "draft"
        ? "Ноорог хадгалагдлаа."
        : statusOf(next, r.publishedAt, at) === "scheduled"
          ? `Товлогдлоо: ${r.publishedAt.replaceAll("-", ".").replace("T", " ")}-д гарна.`
          : published
            ? "Хадгалагдлаа."
            : "Нийтлэгдлээ.",
    );
    // The button stays busy until the post's own page opens.
    if (!v.id) return router.replace(`${LIST}/${r.id}`);
    const done: Draft = { ...draft, publishedAt: r.publishedAt };
    setSaved(done);
    // What was typed while it was being saved stays.
    setV((p) => (p === v ? done : p));
    setStatus(next);
    setNow(at);
    setBusy(null);
  }

  async function remove(id: string) {
    if (!(await confirm(removeQuestion(saved.title)))) return;
    setBusy("delete");
    const r = await deleteBlogPost(id).catch(offline);
    if ("error" in r) {
      setBusy(null);
      return void toast.error(r.error);
    }
    toast.success("Нийтлэлийг устгалаа.");
    leaveTo();
  }

  const wrong = (k: keyof Draft) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `${k}-error` } : null);

  return (
    <div className="space-y-6">
      {confirmDialog}
      {leaveDialog}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="space-y-5 p-5 sm:p-6">
          <Field label="Гарчиг" htmlFor="title" error={errors.title}>
            <Input
              id="title"
              value={v.title}
              maxLength={200}
              {...wrong("title")}
              onChange={(e) => {
                const title = e.target.value;
                setV((p) => ({ ...p, title, slug: slugTouched ? p.slug : slugify(title) }));
                setErrors((p) => ({ ...p, title: undefined, slug: slugTouched ? p.slug : undefined }));
              }}
            />
          </Field>
          <Field label="Товч агуулга" htmlFor="excerpt" hint="Жагсаалтын карт болон хайлтын үр дүнд гарах 1–2 өгүүлбэр." error={errors.excerpt}>
            <Textarea id="excerpt" value={v.excerpt} maxLength={500} rows={2} className="min-h-16" {...wrong("excerpt")} onChange={(e) => set("excerpt", e.target.value)} />
          </Field>
          <RichTextField
            id="bodyHtml"
            label="Агуулга"
            value={v.bodyHtml}
            onChange={(html) => set("bodyHtml", html)}
            onBusyChange={(body) => setUploading((u) => ({ ...u, body }))}
            placeholder="Нийтлэлээ энд бичнэ. Зургийг чирж, хуулж эсвэл зургийн товчоор оруулна."
            className="min-h-80 md:text-base"
            error={errors.bodyHtml}
          />
        </Card>

        <div className="space-y-6">
          <FormCard title="Нүүр зураг">
            <ImageField
              label="Нүүр зураг"
              value={v.coverUrl}
              onChange={(url) => set("coverUrl", url)}
              upload={(file) => uploadImage(file, "blog")}
              onBusyChange={(cover) => setUploading((u) => ({ ...u, cover }))}
              hint="16:9, 1600px орчим өргөн · 8MB хүртэл"
              className="aspect-video"
            />
            <Field label="Эсвэл зургийн холбоос" htmlFor="coverUrl" error={errors.coverUrl}>
              <Input id="coverUrl" inputMode="url" value={v.coverUrl} maxLength={1000} placeholder="https://…" {...wrong("coverUrl")} onChange={(e) => set("coverUrl", e.target.value)} />
            </Field>
          </FormCard>

          <FormCard title="Тохиргоо">
            <Field label="Нийтлэх огноо" htmlFor="publishedAt" hint="Хоосон бол нийтэлмэгц гарна. Ирээдүйн огноо бол тэр үед өөрөө гарна (Улаанбаатарын цагаар)." error={errors.publishedAt}>
              <DateTimePicker id="publishedAt" label="Нийтлэх огноо" value={v.publishedAt} onChange={(x) => set("publishedAt", x)} defaultTime="10:00" clearable invalid={!!errors.publishedAt} />
            </Field>
            <Field
              label="Slug (хаяг)"
              htmlFor="slug"
              tip={initial.id ? "Солибол нийтлэлийн хуучин холбоос ажиллахаа болино." : "Гарчгийг дагаж бичигдэнэ. Хүсвэл өөрчилж болно."}
              hint={<span className="wrap-anywhere">/blog/{v.slug || "…"}</span>}
              error={errors.slug}
            >
              <div className="flex gap-2">
                <Input
                  id="slug"
                  value={v.slug}
                  maxLength={100}
                  autoCapitalize="none"
                  spellCheck={false}
                  {...wrong("slug")}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value.toLowerCase());
                  }}
                  onBlur={() => set("slug", slugify(v.slug))}
                />
                {slugTouched ? (
                  <Button type="button" variant="secondary" className="h-11 px-3 md:h-10" disabled={!v.title.trim() || slugify(v.title) === v.slug} onClick={() => set("slug", slugify(v.title))}>
                    Гарчгаас
                  </Button>
                ) : null}
              </div>
            </Field>
            <Field label="Шошго" htmlFor="tags" hint="Таслалаар тусгаарлана." error={errors.tags}>
              <Input id="tags" value={v.tags} placeholder="Жишээ: обуд, арчилгаа" {...wrong("tags")} onChange={(e) => set("tags", e.target.value)} />
            </Field>
            <details className="group" open={Boolean(initial.seoTitle || initial.seoDescription)}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                Хайлтын системд (SEO)
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="space-y-4 pt-4">
                <Field label="SEO гарчиг" htmlFor="seoTitle" hint="Хоосон бол гарчгийг ашиглана." error={errors.seoTitle}>
                  <Input id="seoTitle" value={v.seoTitle} maxLength={200} {...wrong("seoTitle")} onChange={(e) => set("seoTitle", e.target.value)} />
                </Field>
                <Field label="SEO тайлбар" htmlFor="seoDescription" hint={`${v.seoDescription.length}/300 · Хоосон бол товч агуулгыг ашиглана.`} error={errors.seoDescription}>
                  <Textarea id="seoDescription" value={v.seoDescription} maxLength={300} rows={3} {...wrong("seoDescription")} onChange={(e) => set("seoDescription", e.target.value)} />
                </Field>
              </div>
            </details>
          </FormCard>
        </div>
      </div>

      <FormActionBar hint={dirty ? "Хадгалаагүй өөрчлөлт байна" : v.id ? STATUS_HINT[shown] : "Шинэ нийтлэл"}>
        <Button type="button" variant="secondary" loading={busy === "draft"} disabled={waiting || (!dirty && !published && !!v.id)} onClick={() => void save("draft")}>
          {published ? "Ноорог болгох" : "Ноорог хадгалах"}
        </Button>
        <Button type="button" loading={busy === "published"} disabled={waiting || (published && !dirty)} onClick={() => void save("published")}>
          {published ? "Хадгалах" : "Нийтлэх"}
        </Button>
      </FormActionBar>
      {v.id ? (
        <div className="flex justify-end">
          <Button type="button" variant="ghost" className="text-danger" loading={busy === "delete"} disabled={waiting} onClick={() => void remove(v.id!)}>
            <Trash2 />
            Нийтлэлийг устгах
          </Button>
        </div>
      ) : null}
    </div>
  );
}
