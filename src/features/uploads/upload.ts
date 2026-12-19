"use client";

import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

export type UploadKind = "plate_logo" | "cnc_drawing" | "review_photo" | "custom_request";

export type UploadedFile = { path: string; name: string; size: number; type: string };

/**
 * Uploads a file to private storage through a short-lived signed URL issued by
 * /api/uploads (which checks type and size). Returns the storage path.
 */
export async function uploadFile(kind: UploadKind, file: File): Promise<UploadedFile> {
  if (!isSupabaseConfigured) {
    // Demo mode: nothing is stored.
    return { path: `demo/${file.name}`, name: file.name, size: file.size, type: file.type };
  }
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, name: file.name, size: file.size, type: file.type }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Файл хуулахад алдаа гарлаа");
  const { error } = await createClient()
    .storage.from("customer-uploads")
    .uploadToSignedUrl(body.path, body.token, file, { contentType: file.type });
  if (error) throw new Error("Файл хуулахад алдаа гарлаа");
  return { path: body.path, name: file.name, size: file.size, type: file.type };
}
