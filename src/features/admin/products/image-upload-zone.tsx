"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, UploadCloud, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { offline } from "@/features/admin/ui/offline";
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
  const signed = await createImageUpload({ productId, name: file.name, size: file.size, type: file.type as (typeof IMAGE_TYPES)[number] }).catch(offline);
  if ("error" in signed) return signed;
  const { error } = await createClient()
    .storage.from("product-images")
    .uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type });
  if (error) return { error: "Хуулахад алдаа гарлаа" };
  return { path: signed.path };
}

/** Files dropped on it or picked by a click, uploaded one after another. `uploadOne` returns an error message or null. */
export function ImageUploadZone({ uploadOne }: { uploadOne: (file: File) => Promise<string | null> }) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploading = queue.some((q) => q.status === "queued" || q.status === "uploading");
  const finished = queue.filter((q) => q.status === "done" || q.status === "error").length;

  // Previews are freed when the queue is cleared or the page is left.
  const previews = useRef<string[]>([]);
  function clearQueue() {
    previews.current.forEach((u) => URL.revokeObjectURL(u));
    previews.current = [];
    setQueue([]);
  }
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const setItem = (key: string, p: Partial<QueueItem>) => setQueue((q) => q.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function upload(files: FileList) {
    if (uploading) return;
    const items = [...files].map((file, i) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      const problem = validateFile(file);
      return { key: `${Date.now()}-${i}`, name: file.name, preview, file, status: problem ? ("error" as const) : ("queued" as const), error: problem ?? undefined };
    });
    if (!items.length) return;
    setQueue(items.map(({ key, name, preview, status, error }) => ({ key, name, preview, status, error })));
    let failed = items.filter((x) => x.status === "error").length;
    for (const item of items) {
      if (item.status === "error") continue;
      setItem(item.key, { status: "uploading" });
      const error = await uploadOne(item.file);
      if (error) failed++;
      setItem(item.key, error ? { status: "error", error } : { status: "done" });
    }
    if (fileRef.current) fileRef.current.value = "";
    // The pictures are in the gallery by now; only what went wrong is left to read.
    if (failed) toast.error(`${failed} зураг хуулагдсангүй`);
    else clearQueue();
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={uploading}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
        }}
        className={cn(
          "field-edge flex w-full flex-col items-center gap-1.5 rounded-lg px-4 py-7 text-center transition-colors disabled:cursor-default disabled:opacity-60",
          dragOver ? "bg-accent" : "hover:bg-accent/60",
        )}
      >
        <UploadCloud className={cn("size-6", dragOver ? "text-foreground" : "text-muted-foreground")} aria-hidden />
        <span className="text-sm font-medium">{uploading ? `Хуулж байна… ${finished}/${queue.length}` : "Зургаа энд чирж оруулна уу"}</span>
        <span className="text-xs text-muted-foreground">эсвэл дарж сонгоно уу · JPG / PNG / WebP / AVIF · 10MB хүртэл</span>
      </button>
      {/* Outside the button: a click on a child would come back to its onClick. */}
      <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(",")} multiple hidden onChange={(e) => e.target.files?.length && void upload(e.target.files)} />

      {queue.length ? (
        <ul aria-label="Хуулж буй зургууд" className="space-y-1.5">
          {queue.map((q) => (
            <li key={q.key} className="flex items-center gap-3 rounded-md bg-secondary py-1.5 pl-1.5 pr-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={q.preview} alt="" className={cn("size-9 rounded object-cover", q.status !== "done" && "opacity-60")} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{q.name}</span>
                {q.error ? (
                  <span role="alert" className="block text-xs text-danger">
                    {q.error}
                  </span>
                ) : null}
              </span>
              {q.status === "done" ? (
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Хуулагдсан" />
              ) : q.status === "error" ? (
                <XCircle className="size-4 shrink-0 text-danger" aria-label="Алдаа" />
              ) : (
                <Loader2 className={cn("size-4 shrink-0", q.status === "uploading" ? "animate-spin" : "opacity-40")} aria-label={q.status === "uploading" ? "Хуулж байна" : "Хүлээж байна"} />
              )}
            </li>
          ))}
          {uploading ? null : (
            <li>
              <Button type="button" size="sm" variant="ghost" onClick={clearQueue}>
                Цэвэрлэх
              </Button>
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
