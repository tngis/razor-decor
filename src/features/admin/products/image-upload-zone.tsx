"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, UploadCloud, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { createImageUpload } from "./actions";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "./schema";

type QueueItem = { key: string; name: string; preview: string; status: "queued" | "uploading" | "done" | "error"; error?: string };

function validateFile(file: File): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return "Зөвхөн JPG, PNG, WEBP, AVIF";
  if (file.size > IMAGE_MAX_BYTES) return "10MB-аас их байна";
  return null;
}

/**
 * Uploads a file into product-images under products/<productId>/ through a one-time signed URL.
 * Returns the storage path, or an error message.
 */
export async function uploadProductImageFile(productId: string, file: File): Promise<{ path: string } | { error: string }> {
  const signed = await createImageUpload({ productId, name: file.name, size: file.size, type: file.type as (typeof IMAGE_TYPES)[number] });
  if ("error" in signed) return signed;
  const { error } = await createClient()
    .storage.from("product-images")
    .uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type });
  if (error) return { error: "Хуулахад алдаа гарлаа" };
  return { path: signed.path };
}

/** Drag-and-drop / click-to-pick zone with a per-file progress queue. `uploadOne` returns an error message or null. */
export function ImageUploadZone({ uploadOne }: { uploadOne: (file: File) => Promise<string | null> }) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploading = queue.some((q) => q.status === "queued" || q.status === "uploading");
  const doneCount = queue.filter((q) => q.status === "done" || q.status === "error").length;

  // Free object URLs of finished previews when the queue is cleared / unmounted.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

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
    for (const item of items) {
      if (item.status === "error") continue;
      setItem(item.key, { status: "uploading" });
      const error = await uploadOne(item.file);
      if (error) {
        failed++;
        setItem(item.key, { status: "error", error });
      } else setItem(item.key, { status: "done" });
    }
    if (failed) toast.error(`${failed} зураг хуулагдсангүй`);
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearQueue() {
    previews.current.forEach((u) => URL.revokeObjectURL(u));
    previews.current.length = 0;
    setQueue([]);
  }

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple
        hidden
        onChange={(e) => e.target.files?.length && void upload(e.target.files)}
      />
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
        <span>
          {uploading ? (
            `Хуулж байна… ${doneCount}/${queue.length}`
          ) : (
            <>
              <span className="font-medium text-foreground">Энд чирч оруулах</span> эсвэл дарж сонгох (олон зураг зэрэг болно)
            </>
          )}
        </span>
        <span className="text-xs">JPG, PNG, WEBP, AVIF · 10MB хүртэл</span>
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
    </>
  );
}
