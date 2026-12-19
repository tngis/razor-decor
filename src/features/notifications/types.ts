/** Client-safe notification shapes shared by the API, the bell and the account page. */
export type NotificationType = "order" | "cnc" | "return" | "announcement" | "system";

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationFeed =
  | { enabled: false }
  | { enabled: true; items: AppNotification[]; unread: number };

export type NotificationRow = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export const NOTIFICATION_COLUMNS = "id, type, title, body, href, read_at, created_at";

export function toNotification(r: NotificationRow): AppNotification {
  return { id: r.id, type: r.type, title: r.title, body: r.body, href: r.href, readAt: r.read_at, createdAt: r.created_at };
}
