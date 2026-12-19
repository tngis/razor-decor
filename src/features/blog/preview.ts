"use server";

import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { sanitizeRichText } from "@/lib/sanitize";

/** Returns the HTML exactly as the storefront will render it (staff only; used by the admin live preview). */
export async function previewRichText(html: unknown): Promise<string> {
  await requireRole(["operator", "super_admin"]);
  const parsed = z.string().max(200_000).safeParse(html);
  return parsed.success ? sanitizeRichText(parsed.data) : "";
}
