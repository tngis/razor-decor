import { NextResponse } from "next/server";
import { isNotificationsEnabled } from "@/features/notifications/flag";
import { NOTIFICATION_COLUMNS, toNotification, type NotificationFeed, type NotificationRow } from "@/features/notifications/types";
import { jsonError } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

/** Bell feed: latest notifications + unread count for the signed-in user (RLS scopes rows to them). */
export async function GET(req: Request) {
  if (!(await isNotificationsEnabled())) {
    return NextResponse.json({ enabled: false } satisfies NotificationFeed, { headers: NO_STORE });
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return jsonError("Нэвтэрнэ үү", 401);

  const limitParam = Number(new URL(req.url).searchParams.get("limit") ?? 10);
  const limit = Number.isInteger(limitParam) ? Math.min(Math.max(limitParam, 1), 30) : 10;

  const [list, unread] = await Promise.all([
    supabase
      .from("notifications")
      .select(NOTIFICATION_COLUMNS)
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id).is("read_at", null),
  ]);
  if (list.error || unread.error) {
    console.error("[notifications] feed", list.error?.message ?? unread.error?.message);
    return jsonError("Мэдэгдэл ачаалахад алдаа гарлаа", 500);
  }
  const feed: NotificationFeed = {
    enabled: true,
    items: ((list.data ?? []) as NotificationRow[]).map(toNotification),
    unread: unread.count ?? 0,
  };
  return NextResponse.json(feed, { headers: NO_STORE });
}
