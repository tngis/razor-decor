import { NextResponse } from "next/server";
import { z } from "zod";
import { isNotificationsEnabled } from "@/features/notifications/flag";
import { jsonError, parseJson } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const schema = z.union([
  z.object({ ids: z.array(z.uuid()).min(1).max(200) }),
  z.object({ all: z.literal(true) }),
]);

/** Mark the caller's notifications read: `{ ids }` or `{ all: true }`. */
export async function POST(req: Request) {
  if (!(await isNotificationsEnabled())) return jsonError("Олдсонгүй", 404);
  const parsed = await parseJson(req, schema);
  if (!parsed.ok) return parsed.response;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return jsonError("Нэвтэрнэ үү", 401);

  const ids = "ids" in parsed.data ? parsed.data.ids : null;
  const { data, error } = await supabase.rpc("mark_notifications_read", { p_ids: ids });
  if (error) {
    console.error("[notifications] mark read", error.message);
    return jsonError("Алдаа гарлаа", 500);
  }
  return NextResponse.json({ ok: true, updated: (data as number | null) ?? 0 });
}
