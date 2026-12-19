"use client";

import { ExternalLink, ImagePlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { slugify } from "@/features/admin/catalog-ops/slug";
import { deleteBlogPost, saveBlogPost } from "../actions";
import { blogPostSchema, parseTags, type BlogPostInput } from "../schema";
import { IMAGE_TYPES, uploadBlogImage } from "../upload-image";
import { HtmlEditor } from "./html-editor";

type FormState = Omit<BlogPostInput, "tags"> & { tags: string };
type Errors = Partial<Record<keyof BlogPostInput, string>>;

export function BlogPostForm({ initial }: { initial: BlogPostInput }) {
  const router = useRouter();
  const [v, setV] = useState<FormState>({ ...initial, tags: initial.tags.join(", ") });
  const [errors, setErrors] = useState<Errors>({});
  // New posts follow the title until the slug is edited by hand; existing posts keep their URL.
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(k: K, value: FormState[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function onTitle(title: string) {
    setV((p) => ({ ...p, title, slug: slugTouched ? p.slug : slugify(title) }));
    setErrors((e) => ({ ...e, title: undefined, slug: slugTouched ? e.slug : undefined }));
  }

  async function onCover(file: File) {
    setUploading(true);
    try {
      set("coverUrl", await uploadBlogImage(file));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Зураг хуулахад алдаа гарлаа");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = blogPostSchema.safeParse({ ...v, tags: parseTags(v.tags) });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof BlogPostInput] ??= issue.message;
      setErrors(next);
      toast.error("Талбаруудаа шалгана уу");
      return;
    }
    start(async () => {
      const r = await saveBlogPost(parsed.data);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Хадгаллаа");
      if (!v.id) router.replace(`/admin/blog/${r.id}`);
      else router.refresh();
    });
  }

  function remove() {
    if (!v.id || !confirm("Энэ нийтлэлийг устгах уу? Буцаах боломжгүй.")) return;
    const id = v.id;
    start(async () => {
      const r = await deleteBlogPost(id);
      if ("error" in r) return void toast.error(r.error);
      toast.success("Устгалаа");
      router.push("/admin/blog");
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <Field label="Гарчиг" htmlFor="title" error={errors.title}>
            <Input id="title" value={v.title} onChange={(e) => onTitle(e.target.value)} maxLength={200} aria-invalid={!!errors.title} required />
          </Field>
          <Field label="Slug (URL)" htmlFor="slug" hint={`/blog/${v.slug || "…"}`} error={errors.slug}>
            <div className="flex gap-2">
              <Input
                id="slug"
                value={v.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value.toLowerCase());
                }}
                maxLength={100}
                className="font-mono"
                aria-invalid={!!errors.slug}
              />
              <Button type="button" variant="secondary" onClick={() => set("slug", slugify(v.title))} disabled={!v.title}>
                Гарчгаас
              </Button>
            </div>
          </Field>
          <Field label="Товч агуулга" htmlFor="excerpt" hint="Жагсаалтын карт болон хайлтын тайлбарт харагдана." error={errors.excerpt}>
            <Textarea id="excerpt" value={v.excerpt} onChange={(e) => set("excerpt", e.target.value)} maxLength={500} rows={3} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="body" className="text-sm font-semibold">Агуулга</label>
            <HtmlEditor id="body" value={v.bodyHtml} onChange={(s) => set("bodyHtml", s)} rows={22} allowImages invalid={!!errors.bodyHtml} />
            {errors.bodyHtml ? <p className="text-sm text-danger">{errors.bodyHtml}</p> : null}
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <Field label="Төлөв" htmlFor="status" error={errors.status}>
            <Select id="status" value={v.status} onChange={(e) => set("status", e.target.value as FormState["status"])}>
              <option value="draft">Ноорог</option>
              <option value="published">Нийтлэх</option>
            </Select>
          </Field>
          <Field
            label="Нийтлэх огноо (УБ цаг)"
            htmlFor="publishedAt"
            hint={v.status === "published" ? "Хоосон бол одоо. Ирээдүйн огноо бол тэр үед автоматаар гарна." : "Нийтлэх үед ашиглагдана."}
            error={errors.publishedAt}
          >
            <Input id="publishedAt" type="datetime-local" value={v.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} />
          </Field>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Нүүр зураг</span>
            {v.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.coverUrl} alt="" className="aspect-[16/9] w-full rounded border object-cover" />
            ) : (
              <div className="flex aspect-[16/9] w-full items-center justify-center rounded border border-dashed text-sm text-muted-foreground">Зураггүй</div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                className="sr-only"
                id="cover-file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onCover(f);
                }}
              />
              <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                <ImagePlus /> {uploading ? "Хуулж байна…" : v.coverUrl ? "Солих" : "Зураг оруулах"}
              </Button>
              {v.coverUrl ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => set("coverUrl", "")}>
                  <X /> Хасах
                </Button>
              ) : null}
            </div>
            <p className="text-[13px] text-muted-foreground">16:9, 1600px орчим өргөн. JPG/PNG/WEBP · 8MB хүртэл.</p>
            <Input aria-label="Зургийн холбоос" placeholder="эсвэл https://…" value={v.coverUrl} onChange={(e) => set("coverUrl", e.target.value)} aria-invalid={!!errors.coverUrl} />
            {errors.coverUrl ? <p className="text-sm text-danger">{errors.coverUrl}</p> : null}
          </div>

          <Field label="Шошго" htmlFor="tags" hint="Таслалаар тусгаарлана. Жишээ: обуд, арчилгаа" error={errors.tags}>
            <Input id="tags" value={v.tags} onChange={(e) => set("tags", e.target.value)} />
          </Field>

          <details className="rounded border p-3" open={Boolean(v.seoTitle || v.seoDescription)}>
            <summary className="cursor-pointer text-sm font-semibold">SEO</summary>
            <div className="mt-3 flex flex-col gap-3">
              <Field label="SEO гарчиг" htmlFor="seoTitle" hint="Хоосон бол гарчиг ашиглана." error={errors.seoTitle}>
                <Input id="seoTitle" value={v.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={200} />
              </Field>
              <Field label="SEO тайлбар" htmlFor="seoDescription" hint={`${v.seoDescription.length}/300 · Хоосон бол товч агуулга.`} error={errors.seoDescription}>
                <Textarea id="seoDescription" value={v.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} maxLength={300} rows={3} />
              </Field>
            </div>
          </details>
        </aside>
      </div>

      <div className="sticky bottom-0 flex flex-wrap gap-3 border-t bg-background py-3">
        <Button type="submit" disabled={pending || uploading}>{pending ? "Хадгалж байна…" : "Хадгалах"}</Button>
        <Button type="button" variant="secondary" onClick={() => router.push("/admin/blog")}>Буцах</Button>
        {v.id && initial.status === "published" ? (
          <Button type="button" variant="ghost" asChild>
            <a href={`/blog/${initial.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink /> Сайтад харах
            </a>
          </Button>
        ) : null}
        {v.id ? (
          <Button type="button" variant="ghost" className="ml-auto text-danger" disabled={pending} onClick={remove}>
            Устгах
          </Button>
        ) : null}
      </div>
    </form>
  );
}
