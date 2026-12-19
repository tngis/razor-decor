import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isNotificationsEnabled } from "./flag";
import type { NotificationType } from "./types";

export type NotifyInput = {
  type: NotificationType;
  title: string;
  body?: string | null;
  href?: string | null;
  data?: Record<string, unknown>;
};

/**
 * Inserts an in-site notification for a signed-in customer. Never throws: a failed notification
 * must not break the order/CNC/return action that triggered it. Guests (no user_id) are skipped,
 * they already get an SMS.
 */
export async function notifyUser(userId: string | null | undefined, input: NotifyInput): Promise<void> {
  if (!userId) return;
  try {
    if (!(await isNotificationsEnabled())) return;
    const { error } = await createAdminClient()
      .from("notifications")
      .insert({
        user_id: userId,
        type: input.type,
        title: input.title.slice(0, 200),
        body: input.body ? input.body.slice(0, 2000) : null,
        href: input.href ?? null,
        data: input.data ?? {},
      });
    if (error) console.error("[notifications] insert", error.message);
  } catch (e) {
    console.error("[notifications] notifyUser", e);
  }
}
