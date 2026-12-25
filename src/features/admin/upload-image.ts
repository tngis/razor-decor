"use client";

import { createClient } from "@/lib/supabase/client";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/**
 * Puts a picture into the public product-images bucket and returns its address.
 * What it throws is a sentence to show as it is.
 */
export async function uploadImage(file: File, folder: "sales" | "hero" | "blog"): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("JPG, PNG, WEBP, AVIF зураг оруулна уу");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Зураг 8MB-аас ихгүй байна");
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const bucket = createClient().storage.from("product-images");
  const { error } = await bucket.upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) {
    console.error("image upload failed", error);
    throw new Error("Зураг хуулахад алдаа гарлаа");
  }
  return bucket.getPublicUrl(path).data.publicUrl;
}
