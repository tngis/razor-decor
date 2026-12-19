"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, ImagePlus, Loader2, Star, Trash2, UploadCloud, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AiImagePanel } from "./ai/ai-image-panel";
import { addProductImage, createImageUpload, deleteProductImage, updateProductImages } from "./actions";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "./schema";

export type EditorImage = { id: string; url: string; alt: string | null; colorValue: string | null };

type QueueItem = { key: string; name: string; preview: string; status: "queued" | "uploading" | "done" | "error"; error?: string };

function validateFile(file: File): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return "Зөвхөн JPG, PNG, WEBP, AVIF";
  if (file.size > IMAGE_MAX_BYTES) return "10MB-аас их байна";
  return null;
}

export function ImagesEditor({
  productId,
  productName,
  initialImages,
  colorValues,
}: {
  productId: string;
  productName: string;
  initialImages: EditorImage[];
  /** Values of the product's color option, for binding an image to a color. */
  colorValues: string[];
}) {
  const [images, setImages] = useState(initialImages);
  const [snapshot, setSnapshot] = useState(initialImages);
  if (snapshot !== initialImages) {
    // Server sent a fresh list (upload/delete): keep local order and edits, add new, drop removed.
    setSnapshot(initialImages);
    setImages((cur) => {
      const ids = new Set(initialImages.map((x) => x.id));
      const kept = cur.filter((x) => ids.has(x.id));
      const known = new Set(kept.map((x) => x.id));
      return [...kept, ...initialImages.filter((x) => !known.has(x.id))];
    });
  }
  const [dirty, setDirty] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploading = queue.some((q) => q.status === "queued" || q.status === "uploading");
  const doneCount = queue.filter((q) => q.status === "done" || q.status === "error").length;

  // Free object URLs of finished previews when the queue is cleared / unmounted.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const patch = (i: number, p: Partial<EditorImage>) => {
    setImages((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
    setDirty(true);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
    setDirty(true);
  };

  const setItem = (key: string, p: Partial<QueueItem>) => setQueue((q) => q.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function upload(files: FileList | File[]) {
    if (uploading) return;
    const list = [...files];
    if (!list.length) return;
    const items: (QueueItem & { file: File })[] = list.map((file, i) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      const problem = validateFile(file);
      return { key: `${Date.now()}-${i}`, name: file.name, preview, file, status: problem ? "error" : "queued", error: problem ?? undefined };
    });
    setQueue(items.map((x) => ({ key: x.key, name: x.name, preview: x.preview, status: x.status, error: x.error })));
    let failed = items.filter((x) => x.status === "error").length;
    const fail = (key: string, error: string) => {
      failed++;
      setItem(key, { status: "error", error });
    };
    for (const item of items) {
      if (item.status === "error") continue;
      const { file } = item;
      setItem(item.key, { status: "uploading" });
      const signed = await createImageUpload({ productId, name: file.name, size: file.size, type: file.type as (typeof IMAGE_TYPES)[number] });
      if ("error" in signed) {
        fail(item.key, signed.error);
        continue;
      }
      const { error } = await createClient()
        .storage.from("product-images")
        .uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type });
      if (error) {
        fail(item.key, "Хуулахад алдаа гарлаа");
        continue;
      }
      const r = await addProductImage(productId, signed.path, productName);
      if ("error" in r) fail(item.key, r.error);
      else setItem(item.key, { status: "done" });
    }
    if (failed) toast.error(`${failed} зураг хуулагдсангүй`);
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearQueue() {
    previews.current.forEach((u) => URL.revokeObjectURL(u));
    previews.current.length = 0;
    setQueue([]);
  }

  function persistOrder(next: EditorImage[], message: string) {
    start(async () => {
      const r = await updateProductImages({
        productId,
        images: next.map((x) => ({ id: x.id, alt: x.alt ?? "", colorValue: x.colorValue ?? "" })),
      });
      if ("error" in r) toast.error(r.error);
      else {
        setDirty(false);
        toast.success(message);
      }
    });
  }

  /** Moves an image to position 0 (cover) and saves the order right away. */
  function makeMain(i: number) {
    if (i === 0) return;
    const next = [images[i], ...images.filter((_, j) => j !== i)];
    setImages(next);
    persistOrder(next, "Нүүр зураг солигдлоо");
  }

  function saveMeta() {
    persistOrder(images, "Зургийн дараалал хадгалагдлаа");
  }

  function remove(img: EditorImage) {
    if (!confirm("Зургийг устгах уу?")) return;
    start(async () => {
      const r = await deleteProductImage(productId, img.id);
      if ("error" in r) toast.error(r.error);
      else setImages((xs) => xs.filter((x) => x.id !== img.id));
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Зураг ({images.length})</h2>
          <p className="text-sm text-muted-foreground">Эхний зураг нүүр зураг болно. JPG, PNG, WEBP · 10MB хүртэл.</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          multiple
          hidden
          onChange={(e) => e.target.files?.length && void upload(e.target.files)}
        />
        <Button type="button" size="sm" variant="secondary" disabled={uploading} onClick={() => fileRef.current?.click()}>
          <ImagePlus aria-hidden /> {uploading ? `Хуулж байна ${doneCount}/${queue.length}…` : "Зураг нэмэх"}
        </Button>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label="Зураг чирж оруулах эсвэл сонгох"
        onClick={() => !uploading && fileRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !uploading) {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded border-2 border-dashed p-6 text-center text-sm text-muted-foreground transition-colors",
          dragOver ? "border-foreground bg-muted" : "hover:bg-muted/50",
          uploading && "pointer-events-none opacity-60",
        )}
      >
        <UploadCloud className="size-6" aria-hidden />
        <span><span className="font-medium text-foreground">Энд чирч оруулах</span> эсвэл дарж сонгох (олон зураг зэрэг болно)</span>
      </div>

      {queue.length ? (
        <div className="flex flex-col gap-2 rounded bg-muted/50 p-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span>{uploading ? `Хуулж байна… ${doneCount}/${queue.length}` : `Дууссан: ${queue.filter((q) => q.status === "done").length}/${queue.length}`}</span>
            {!uploading ? (
              <Button type="button" size="sm" variant="ghost" onClick={clearQueue}>Цэвэрлэх</Button>
            ) : null}
          </div>
          <div className="h-1.5 overflow-hidden rounded bg-border">
            <div className="h-full bg-foreground transition-all" style={{ width: `${(doneCount / queue.length) * 100}%` }} />
          </div>
          <ul className="flex flex-wrap gap-2">
            {queue.map((q) => (
              <li key={q.key} className="relative w-20" title={q.error ? `${q.name}: ${q.error}` : q.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={q.preview} alt="" className={cn("size-20 rounded object-cover", q.status !== "done" && "opacity-60")} />
                <span className="absolute right-1 top-1 rounded-full bg-background">
                  {q.status === "uploading" || q.status === "queued" ? (
                    <Loader2 className={cn("size-4", q.status === "uploading" && "animate-spin")} aria-label="Хуулж байна" />
                  ) : q.status === "done" ? (
                    <CheckCircle2 className="size-4 text-success" aria-label="Хуулагдсан" />
                  ) : (
                    <XCircle className="size-4 text-danger" aria-label="Алдаа" />
                  )}
                </span>
                {q.error ? <p className="truncate text-[11px] text-danger">{q.error}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {images.length === 0 ? (
        <p className="rounded bg-muted p-6 text-center text-sm text-muted-foreground">Зураг алга</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img, i) => (
            <li key={img.id} className="flex flex-col gap-2 rounded border p-2">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt ?? ""} className="aspect-square w-full rounded bg-muted object-cover" />
                {i === 0 ? <span className="absolute left-2 top-2 rounded bg-foreground px-2 py-0.5 text-xs font-semibold text-background">Нүүр</span> : null}
              </div>
              <Input aria-label="Alt текст" placeholder="Alt текст" className="h-9 text-sm" value={img.alt ?? ""} onChange={(e) => patch(i, { alt: e.target.value })} />
              {colorValues.length ? (
                <Select aria-label="Өнгө" className="h-9 text-sm" value={img.colorValue ?? ""} onChange={(e) => patch(i, { colorValue: e.target.value || null })}>
                  <option value="">Бүх өнгөнд</option>
                  {colorValues.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  {img.colorValue && !colorValues.includes(img.colorValue) ? <option value={img.colorValue}>{img.colorValue}</option> : null}
                </Select>
              ) : null}
              <div className="flex justify-between">
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="ghost" aria-label="Нүүр зураг болгох" title="Нүүр зураг болгох" disabled={i === 0 || pending} onClick={() => makeMain(i)}>
                    <Star aria-hidden className={i === 0 ? "fill-current" : undefined} />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label="Өмнө" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label="Хойно" disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown aria-hidden />
                  </Button>
                </div>
                <Button type="button" size="sm" variant="ghost" aria-label="Устгах" disabled={pending} onClick={() => remove(img)}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {images.length ? (
        <div className="flex items-center gap-3">
          <Button type="button" size="sm" disabled={pending || !dirty} onClick={saveMeta}>Дараалал, тайлбар хадгалах</Button>
          {dirty ? <span className="text-sm text-warning">Хадгалаагүй өөрчлөлт байна</span> : null}
        </div>
      ) : null}

      <AiImagePanel productId={productId} productName={productName} images={images.map((x) => ({ id: x.id, url: x.url }))} />
    </section>
  );
}
