"use client";

import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { previewRichText } from "../preview";
import { IMAGE_TYPES, uploadBlogImage } from "../upload-image";
import { RICH_TEXT_CLASS } from "./rich-text";

type Wrap = { label: string; icon: React.ReactNode; before: string; after: string; placeholder: string };

const TOOLS: Wrap[] = [
  { label: "Гарчиг 2", icon: <Heading2 />, before: "<h2>", after: "</h2>", placeholder: "Гарчиг" },
  { label: "Гарчиг 3", icon: <Heading3 />, before: "<h3>", after: "</h3>", placeholder: "Дэд гарчиг" },
  { label: "Тод", icon: <Bold />, before: "<strong>", after: "</strong>", placeholder: "тод" },
  { label: "Налуу", icon: <Italic />, before: "<em>", after: "</em>", placeholder: "налуу" },
  { label: "Холбоос", icon: <Link2 />, before: '<a href="https://">', after: "</a>", placeholder: "холбоос" },
  { label: "Жагсаалт", icon: <List />, before: "<ul>\n  <li>", after: "</li>\n</ul>", placeholder: "Зүйл" },
  { label: "Дугаартай жагсаалт", icon: <ListOrdered />, before: "<ol>\n  <li>", after: "</li>\n</ol>", placeholder: "Зүйл" },
  { label: "Ишлэл", icon: <Quote />, before: "<blockquote>", after: "</blockquote>", placeholder: "Ишлэл" },
  { label: "Зураас", icon: <Minus />, before: "<hr />\n", after: "", placeholder: "" },
];

/**
 * Plain HTML textarea with a small tag toolbar and a live preview that is sanitized on the server
 * with the same allow-list the storefront uses, so the preview matches what gets published.
 */
export function HtmlEditor({
  id,
  value,
  onChange,
  rows = 16,
  allowImages = false,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  allowImages?: boolean;
  invalid?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      previewRichText(value)
        .then((html) => !cancelled && setPreview(html))
        .catch(() => undefined);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [value]);

  function insert(before: string, after: string, placeholder: string) {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  async function onFile(file: File) {
    setUploading(true);
    try {
      const url = await uploadBlogImage(file);
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/["<>]/g, "");
      insert(`<img src="${url}" alt="${alt}" />\n`, "", "");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Зураг хуулахад алдаа гарлаа");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Форматлах">
          {TOOLS.map((t) => (
            <Button key={t.label} type="button" variant="ghost" size="sm" aria-label={t.label} title={t.label} onClick={() => insert(t.before, t.after, t.placeholder)}>
              {t.icon}
            </Button>
          ))}
          {allowImages ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onFile(f);
                }}
              />
              <Button type="button" variant="ghost" size="sm" disabled={uploading} title="Зураг оруулах" onClick={() => fileRef.current?.click()}>
                <ImagePlus /> {uploading ? "Хуулж байна…" : "Зураг"}
              </Button>
            </>
          ) : null}
        </div>
        <Textarea
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          spellCheck={false}
          aria-invalid={invalid}
          className="font-mono text-[13px] leading-relaxed"
          placeholder="<p>Текстээ энд бичнэ…</p>"
        />
        <p className="text-[13px] text-muted-foreground">
          HTML: p, h2, h3, strong, em, ul/ol/li, blockquote, a, img, hr. Бусад таг, скрипт хадгалахад автоматаар хасагдана.
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-semibold">Урьдчилан харах</span>
        <div className={cn("min-h-40 overflow-auto rounded border p-4", RICH_TEXT_CLASS)}>
          {preview ? <div dangerouslySetInnerHTML={{ __html: preview }} /> : <p className="text-muted-foreground">Хоосон</p>}
        </div>
      </div>
    </div>
  );
}
