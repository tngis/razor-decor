import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AI_CANDIDATE_BUCKET, aiCandidatePrefix, aiGenerateSchema, type AiCandidate } from "@/features/admin/products/ai/presets";
import { AiImageError, editImage, generateImages, isImageAiConfigured } from "@/lib/ai/openai-images";
import { takeRateLimit } from "@/lib/rate-limit";
import { jsonError, parseJson } from "@/lib/api";
import { getProfile, isStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/** Image generation regularly takes 30–90s (more for n>1 / high quality). */
export const maxDuration = 300;

const PRODUCT_BUCKET = "product-images";
const RATE_LIMIT = 12;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const STALE_MS = 6 * 60 * 60 * 1000;
const EDIT_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

function productImagePath(url: string): string | null {
  const marker = `/storage/v1/object/public/${PRODUCT_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}

/** Drops candidates nobody picked (older than STALE_MS) so the private bucket does not grow. */
async function cleanupStale(db: ReturnType<typeof createAdminClient>, productId: string) {
  const prefix = aiCandidatePrefix(productId);
  const { data } = await db.storage.from(AI_CANDIDATE_BUCKET).list(prefix.slice(0, -1), { limit: 100 });
  const now = Date.now();
  const stale = (data ?? [])
    .filter((f) => f.created_at && now - new Date(f.created_at).getTime() > STALE_MS)
    .map((f) => `${prefix}${f.name}`);
  if (stale.length) await db.storage.from(AI_CANDIDATE_BUCKET).remove(stale);
}

/**
 * Generates AI product image candidates (text→image or edit of an existing product image).
 * Results are stored privately and returned as short-lived signed URLs; nothing is attached
 * to the product until staff pick candidates (saveAiImages server action).
 */
export async function POST(req: Request) {
  const profile = await getProfile();
  if (!profile) return jsonError("Нэвтэрнэ үү", 401);
  if (!isStaff(profile.role)) return jsonError("Эрх хүрэхгүй", 403);
  if (!isImageAiConfigured()) return jsonError("OPENAI_API_KEY тохируулаагүй тул AI зураг үүсгэх боломжгүй.", 503);

  const parsed = await parseJson(req, aiGenerateSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  const limit = takeRateLimit(`ai-img:${profile.id}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limit.ok) {
    return jsonError(`Хэт олон хүсэлт илгээлээ. ${Math.ceil(limit.retryAfterSec / 60)} минутын дараа дахин оролдоно уу.`, 429);
  }

  const db = createAdminClient();
  const { data: product } = await db.from("products").select("id").eq("id", input.productId).maybeSingle();
  // Draft mode is for the new-product form only: once the row exists, the normal checks apply.
  if (input.draft ? product : !product) return jsonError(input.draft ? "Бараа аль хэдийн үүссэн байна" : "Бараа олдсонгүй", input.draft ? 409 : 404);

  try {
    let images;
    if (input.mode === "edit") {
      // The reference must be one of THIS product's images; read it from storage, never fetch arbitrary URLs.
      // A draft has no rows yet, so its uploads are recognised by their products/<draftId>/ folder.
      const refPath = productImagePath(input.referenceUrl!);
      const { data: owned } = input.draft
        ? { data: refPath?.startsWith(`products/${input.productId}/`) && !refPath.includes("..") ? { id: input.productId } : null }
        : await db
            .from("product_images")
            .select("id")
            .eq("product_id", input.productId)
            .eq("url", input.referenceUrl!)
            .maybeSingle();
      const path = owned ? refPath : null;
      if (!path) return jsonError("Лавлах зураг энэ барааных биш байна", 422);
      const ext = path.split(".").pop()?.toLowerCase() ?? "";
      const type = EDIT_TYPES[ext];
      if (!type) return jsonError("Засварлах зураг JPG, PNG эсвэл WEBP байх ёстой (AVIF дэмжихгүй)", 422);
      const { data: blob, error } = await db.storage.from(PRODUCT_BUCKET).download(path);
      if (error || !blob) return jsonError("Лавлах зургийг уншиж чадсангүй", 502);
      images = await editImage({
        prompt: input.prompt,
        size: input.size,
        n: input.n,
        quality: input.quality,
        transparent: input.transparent,
        image: new Blob([await blob.arrayBuffer()], { type }),
        filename: `reference.${ext === "jpeg" ? "jpg" : ext}`,
      });
    } else {
      images = await generateImages({
        prompt: input.prompt,
        size: input.size,
        n: input.n,
        quality: input.quality,
        transparent: input.transparent,
      });
    }

    void cleanupStale(db, input.productId).catch(() => {});

    const prefix = aiCandidatePrefix(input.productId);
    const paths: string[] = [];
    for (const img of images.slice(0, input.n)) {
      const path = `${prefix}${randomUUID()}.${img.ext}`;
      const { error } = await db.storage.from(AI_CANDIDATE_BUCKET).upload(path, img.bytes, { contentType: img.contentType });
      if (error) {
        console.error(error);
        continue;
      }
      paths.push(path);
    }
    if (!paths.length) return jsonError("Үүсгэсэн зургийг хадгалж чадсангүй", 500);
    const { data: signed } = await db.storage.from(AI_CANDIDATE_BUCKET).createSignedUrls(paths, 3600);
    const candidates: AiCandidate[] = (signed ?? [])
      .flatMap((s) => (s.path && s.signedUrl ? [{ path: s.path, url: s.signedUrl }] : []));
    return NextResponse.json({ candidates });
  } catch (e) {
    if (e instanceof AiImageError) return jsonError(e.message, e.status);
    console.error(e);
    return jsonError("AI зураг үүсгэхэд алдаа гарлаа", 500);
  }
}
