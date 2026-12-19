import "server-only";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_COLUMNS, toNotification, type AppNotification, type NotificationRow } from "./types";

export const NOTIFICATIONS_PAGE_SIZE = 20;

/** One page of the signed-in user's notifications (RLS limits rows to the caller). */
export async function getMyNotifications(userId: string, page: number) {
  const supabase = await createClient();
  const from = (page - 1) * NOTIFICATIONS_PAGE_SIZE;
  const [list, unread] = await Promise.all([
    supabase
      .from("notifications")
      .select(NOTIFICATION_COLUMNS, { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + NOTIFICATIONS_PAGE_SIZE - 1),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
  ]);
  if (list.error) console.error("[notifications] page", list.error.message);
  const items: AppNotification[] = ((list.data ?? []) as NotificationRow[]).map(toNotification);
  return { items, total: list.count ?? 0, unread: unread.count ?? 0, error: Boolean(list.error) };
}
