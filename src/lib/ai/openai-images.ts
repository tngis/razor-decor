import "server-only";
import { serverEnv } from "@/lib/env";

/**
 * Thin client for the OpenAI Images API (no SDK, plain fetch).
 *
 * - Text → image: POST /v1/images/generations (JSON).
 * - Image → image: POST /v1/images/edits (multipart, field `image`).
 * GPT image models always answer with `data[].b64_json`; `response_format` is not sent.
 * Transparent cutouts need `background: "transparent"` + `output_format: "png"`.
 */

const OPENAI = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-image-1";
/** gpt-image-2 rejects `background=transparent`; cutouts fall back to gpt-image-1. */
const TRANSPARENT_FALLBACK_MODEL = "gpt-image-1";
const TIMEOUT_MS = 150_000;

export const AI_IMAGE_SIZES = ["1024x1024", "1536x1024", "1024x1536"] as const;
export type AiImageSize = (typeof AI_IMAGE_SIZES)[number];
export type AiImageQuality = "low" | "medium" | "high";

export type GeneratedImage = { bytes: Buffer; contentType: string; ext: string };

/** Error whose message is safe (Mongolian) to show staff. */
export class AiImageError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = "AiImageError";
  }
}

function readEnv(): { key: string; model: string } {
  let key = process.env.OPENAI_API_KEY ?? "";
  let model = process.env.OPENAI_IMAGE_MODEL ?? "";
  try {
    const e = serverEnv();
    key = e.OPENAI_API_KEY ?? key;
    model = e.OPENAI_IMAGE_MODEL ?? model;
  } catch {
    // Other server keys missing: still honour the raw OpenAI vars.
  }
  return { key: key.trim(), model: model.trim() || DEFAULT_MODEL };
}

export function isImageAiConfigured() {
  return Boolean(readEnv().key);
}

type OpenAiImageResponse = {
  data?: { b64_json?: string }[];
  output_format?: string;
  error?: { message?: string; code?: string | null; type?: string };
};

/** Maps OpenAI failures to friendly Mongolian messages; the raw message goes to the server log. */
function toFriendly(status: number, err: OpenAiImageResponse["error"]): AiImageError {
  const code = `${err?.code ?? ""} ${err?.type ?? ""}`.toLowerCase();
  const msg = (err?.message ?? "").toLowerCase();
  console.error("[openai-images]", status, err?.code, err?.message);
  if (code.includes("moderation") || code.includes("content_policy") || msg.includes("safety system") || msg.includes("content policy")) {
    return new AiImageError("Тайлбар эсвэл зураг OpenAI-ийн агуулгын бодлогод нийцээгүй. Тайлбараа өөрчлөөд дахин оролдоно уу.", 422);
  }
  if (code.includes("insufficient_quota") || code.includes("billing") || msg.includes("quota") || msg.includes("billing")) {
    return new AiImageError("OpenAI данс дээрх лимит/төлбөр дууссан байна. Админд хандана уу.", 402);
  }
  if (status === 429) return new AiImageError("OpenAI түр ачаалалтай байна. Хэсэг хүлээгээд дахин оролдоно уу.", 429);
  if (status === 401 || status === 403) {
    if (msg.includes("verif")) return new AiImageError("OpenAI байгууллагын баталгаажуулалт хийгдээгүй тул энэ загварыг ашиглах боломжгүй.", 403);
    return new AiImageError("OPENAI_API_KEY буруу эсвэл эрхгүй байна.", 503);
  }
  if (status === 404 || msg.includes("model")) return new AiImageError("Тохируулсан AI загвар (OPENAI_IMAGE_MODEL) олдсонгүй эсвэл энэ тохиргоог дэмжихгүй.", 400);
  if (status === 400) return new AiImageError("AI хүсэлт буруу байна (хэмжээ, зураг эсвэл тайлбараа шалгана уу).", 400);
  return new AiImageError("AI зураг үүсгэхэд алдаа гарлаа. Дахин оролдоно уу.", 502);
}

async function call(path: string, body: FormData | string): Promise<GeneratedImage[]> {
  const { key } = readEnv();
  if (!key) throw new AiImageError("OPENAI_API_KEY тохируулаагүй байна.", 503);
  let res: Response;
  try {
    res = await fetch(`${OPENAI}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}),
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (e) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new AiImageError("AI зураг үүсгэх хугацаа хэтэрлээ. Цөөн хувилбар эсвэл бага чанараар дахин оролдоно уу.", 504);
    }
    console.error("[openai-images] network", e);
    throw new AiImageError("OpenAI-тай холбогдож чадсангүй.", 502);
  }
  const json = (await res.json().catch(() => null)) as OpenAiImageResponse | null;
  if (!res.ok || !json) throw toFriendly(res.status, json?.error);
  const format = json.output_format ?? "png";
  const ext = format === "jpeg" ? "jpg" : format;
  const contentType = format === "jpeg" ? "image/jpeg" : `image/${format}`;
  const out = (json.data ?? [])
    .map((d) => d.b64_json)
    .filter((b): b is string => !!b)
    .map((b64) => ({ bytes: Buffer.from(b64, "base64"), contentType, ext }));
  if (!out.length) throw new AiImageError("AI зураг буцаасангүй. Дахин оролдоно уу.", 502);
  return out;
}

export type ImageRequest = {
  prompt: string;
  size: AiImageSize;
  n: number;
  quality?: AiImageQuality;
  transparent?: boolean;
};

function modelFor(transparent?: boolean) {
  const { model } = readEnv();
  return transparent && model.startsWith("gpt-image-2") ? TRANSPARENT_FALLBACK_MODEL : model;
}

/** Text → image. */
export async function generateImages(req: ImageRequest): Promise<GeneratedImage[]> {
  return call(
    "/images/generations",
    JSON.stringify({
      model: modelFor(req.transparent),
      prompt: req.prompt,
      size: req.size,
      quality: req.quality ?? "medium",
      n: req.n,
      ...(req.transparent ? { background: "transparent", output_format: "png" } : {}),
    }),
  );
}

/** Image → image (clean background, place in scene…) from one reference image. */
export async function editImage(req: ImageRequest & { image: Blob; filename: string }): Promise<GeneratedImage[]> {
  const form = new FormData();
  form.append("model", modelFor(req.transparent));
  form.append("image", req.image, req.filename);
  form.append("prompt", req.prompt);
  form.append("size", req.size);
  form.append("quality", req.quality ?? "medium");
  form.append("n", String(req.n));
  if (req.transparent) {
    form.append("background", "transparent");
    form.append("output_format", "png");
  }
  return call("/images/edits", form);
}
