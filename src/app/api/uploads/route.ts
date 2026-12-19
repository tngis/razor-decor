import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { validateUpload } from "@/features/uploads/rules";
import { jsonError, parseJson } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  kind: z.enum(["plate_logo", "cnc_drawing", "review_photo", "custom_request"]),
  name: z.string().min(1).max(200),
  size: z.number().int().positive(),
  type: z.string().max(100),
});

/** Issues a one-time signed upload URL into the private customer-uploads bucket. */
export async function POST(req: Request) {
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;
  const { kind, name, size, type } = parsed.data;
  const problem = validateUpload(kind, { name, size, type });
  if (problem) return jsonError(problem, 422);

  const ext = name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "bin";
  const day = new Date().toISOString().slice(0, 10);
  const path = `${kind}/${day}/${randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from("customer-uploads").createSignedUploadUrl(path);
  if (error || !data) return jsonError("Файл хуулах боломжгүй байна", 500);
  return NextResponse.json({ path: data.path, token: data.token });
}
