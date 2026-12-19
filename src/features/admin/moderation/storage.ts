import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Signs paths in the private customer-uploads bucket (1 hour). Absolute URLs pass through
 * unchanged. Call only after requireRole(). Returns a map path -> URL; unsignable paths are omitted.
 */
export async function signCustomerUploads(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const toSign = [...new Set(paths.filter(Boolean))];
  for (const p of toSign) if (/^https?:\/\//.test(p)) out.set(p, p);
  const storagePaths = toSign.filter((p) => !out.has(p));
  if (!storagePaths.length) return out;
  const { data, error } = await createAdminClient().storage.from("customer-uploads").createSignedUrls(storagePaths, 3600);
  if (error) {
    console.error(error);
    return out;
  }
  for (const s of data ?? []) if (s.path && s.signedUrl) out.set(s.path, s.signedUrl);
  return out;
}
