import { z } from "zod";

/** Shared (client + server) definitions for the product editor's AI image panel. */

export const AI_MAX_VARIANTS = 4;
export const AI_CANDIDATE_BUCKET = "customer-uploads";
/** Candidates live in the private bucket until staff pick them: ai-candidates/<productId>/<uuid>.<ext>. */
export const aiCandidatePrefix = (productId: string) => `ai-candidates/${productId}/`;
export const AI_CANDIDATE_RE = /^ai-candidates\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|webp|jpg)$/;

export const AI_SIZES = [
  { value: "1024x1024", label: "Дөрвөлжин 1:1" },
  { value: "1536x1024", label: "Хэвтээ 3:2" },
  { value: "1024x1536", label: "Босоо 2:3" },
] as const;

export const AI_QUALITIES = [
  { value: "low", label: "Хурдан (бага чанар)" },
  { value: "medium", label: "Дунд" },
  { value: "high", label: "Өндөр (удаан)" },
] as const;

export type AiPresetKey = "packshot" | "apartment" | "garage" | "car" | "cutout" | "custom";

export const AI_PRESETS: { key: AiPresetKey; label: string; transparent?: boolean; scene: string; edit: string }[] = [
  {
    key: "packshot",
    label: "Студийн packshot (цагаан фон)",
    scene:
      "Professional e-commerce studio packshot of the product, centered on a seamless pure white background, soft diffused studio lighting, subtle natural contact shadow, the whole product visible and not cropped, sharp focus, photorealistic, no text, no props.",
    edit:
      "Keep the product exactly as in the reference image (shape, proportions, colour, material, finish, any engraving or text). Remove the background and place the product centered on a seamless pure white studio background with soft diffused lighting and a subtle contact shadow. Do not crop the product. No props, no added text.",
  },
  {
    key: "apartment",
    label: "Орчин үеийн монгол байранд",
    scene:
      "Lifestyle interior photo of the product used as decor in a modern Ulaanbaatar apartment: clean minimal living room, warm natural daylight from a large window, neutral walls, light wood and textiles, tasteful and realistic, the product is the clear hero of the frame, photorealistic, no text.",
    edit:
      "Keep the product exactly as in the reference image. Place it naturally as decor in a modern Ulaanbaatar apartment interior (minimal living room, warm natural window light, neutral walls, light wood), at a realistic scale with matching lighting and shadows. The product stays the clear hero. No added text.",
  },
  {
    key: "garage",
    label: "Гараж / workshop",
    scene:
      "Lifestyle photo of the product in a clean modern garage or workshop with a car enthusiast vibe: concrete floor, metal shelving, moody but well lit, shallow depth of field, the product is the hero, photorealistic, no text, no logos.",
    edit:
      "Keep the product exactly as in the reference image. Place it in a clean modern garage / workshop scene (concrete, metal shelving, moody but well-lit), realistic scale, matching light and shadows. No added text or logos.",
  },
  {
    key: "car",
    label: "Машин дээр",
    scene:
      "Automotive lifestyle photo showing the product mounted on or used with a modern car, realistic installation, outdoor urban setting at golden hour, close-up that highlights the product, photorealistic, no readable licence plate, no brand logos, no text.",
    edit:
      "Keep the product exactly as in the reference image. Show it realistically mounted on or used with a modern car in an urban setting at golden hour, close-up so the product is the hero, correct perspective and reflections. No readable licence plate, no brand logos, no added text.",
  },
  {
    key: "cutout",
    label: "Тунгалаг фонтой cutout (PNG)",
    transparent: true,
    scene:
      "Isolated product cutout on a fully transparent background, the complete product visible and centered, crisp clean edges, no shadow, no backdrop, no text, photorealistic.",
    edit:
      "Extract the product from the reference image and isolate it on a fully transparent background. Preserve exactly its shape, proportions, colour, material, finish and any text or engraving, and keep the camera angle. Remove everything else (background, surface, shadows, props). Crisp edges, no halo, no added text.",
  },
  { key: "custom", label: "Өөрийн тайлбар", scene: "", edit: "" },
];

export type AiProductContext = { name: string; category: string | null; shortDescription: string | null };

/** Default prompt: preset art direction + what the product is (Mongolian names are fine for the model). */
export function buildAiPrompt(preset: AiPresetKey, mode: "generate" | "edit", ctx: AiProductContext): string {
  const p = AI_PRESETS.find((x) => x.key === preset) ?? AI_PRESETS[0];
  const subject = [
    `Product: "${ctx.name}"`,
    ctx.category ? `category: ${ctx.category}` : null,
    ctx.shortDescription ? `description: ${ctx.shortDescription}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const shop = "The shop sells metal wall decor, custom licence-plate style signs and car accessories.";
  if (preset === "custom") return mode === "edit" ? "" : `${subject}. ${shop}`;
  return mode === "edit" ? `${p.edit}\n\n${subject}.` : `${subject}. ${shop}\n\n${p.scene}`;
}

export const aiGenerateSchema = z
  .object({
    productId: z.guid(),
    mode: z.enum(["generate", "edit"]),
    prompt: z.string().trim().min(10, "Тайлбар хэт богино байна").max(3000, "Тайлбар хэт урт байна"),
    size: z.enum(["1024x1024", "1536x1024", "1024x1536"]),
    quality: z.enum(["low", "medium", "high"]).default("medium"),
    n: z.number().int().min(1).max(AI_MAX_VARIANTS),
    transparent: z.boolean().default(false),
    /** Edit mode: public URL of one of this product's images. */
    referenceUrl: z.url().optional(),
    /** New-product form: no product row yet, productId is the draft id its uploads live under. */
    draft: z.boolean().default(false),
  })
  .refine((v) => v.mode === "generate" || !!v.referenceUrl, { message: "Лавлах зураг сонгоно уу", path: ["referenceUrl"] });

export type AiGenerateInput = z.input<typeof aiGenerateSchema>;
export type AiCandidate = { path: string; url: string };
