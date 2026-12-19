"use client";

import { createClient } from "@/lib/supabase/client";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/** Uploads an image to the public product-images bucket under `blog/` and returns its public URL. */
export async function uploadBlogImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("JPG, PNG, WEBP, AVIF зураг оруулна уу");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Зураг 8MB-аас ихгүй байна");
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `blog/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error("Зураг хуулахад алдаа гарлаа");
  return supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}
