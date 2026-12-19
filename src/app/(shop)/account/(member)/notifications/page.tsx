import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/misc";
import { MarkAllReadButton, NotificationList } from "@/features/notifications/components/notification-list";
import { isNotificationsEnabled } from "@/features/notifications/flag";
import { getMyNotifications, NOTIFICATIONS_PAGE_SIZE } from "@/features/notifications/queries";
import { requireProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Мэдэгдэл", robots: { index: false } };

export default async function NotificationsPage({ searchParams }: PageProps<"/account/notifications">) {
  const profile = await requireProfile("/account/notifications");
  if (!(await isNotificationsEnabled())) notFound();
  const { page: pageParam } = await searchParams;
  const parsed = Number(typeof pageParam === "string" ? pageParam : 1);
  const page = Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 1000) : 1;
  const { items, total, unread, error } = await getMyNotifications(profile.id, page);
  const pages = Math.max(1, Math.ceil(total / NOTIFICATIONS_PAGE_SIZE));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[34px] font-bold">Мэдэгдэл</h1>
          <p className="text-muted-foreground">{unread > 0 ? `Уншаагүй ${unread}` : "Бүх мэдэгдлийг уншсан"}</p>
        </div>
        <MarkAllReadButton disabled={unread === 0} />
      </div>

      {error ? <p className="rounded border border-danger p-4 text-danger">Мэдэгдэл ачаалахад алдаа гарлаа.</p> : null}
      {items.length ? (
        <NotificationList items={items} />
      ) : !error ? (
        <EmptyState title="Мэдэгдэл алга" description="Захиалгын явц, CNC санал болон дэлгүүрийн мэдээлэл энд харагдана." />
      ) : null}

      {pages > 1 ? (
        <nav aria-label="Хуудаслалт" className="flex items-center justify-center gap-2 text-sm">
          <PageLink page={page - 1} disabled={page <= 1}>Өмнөх</PageLink>
          <span className="px-2 text-muted-foreground">{page} / {pages}</span>
          <PageLink page={page + 1} disabled={page >= pages}>Дараах</PageLink>
        </nav>
      ) : null}
    </div>
  );
}

function PageLink({ page, disabled, children }: { page: number; disabled: boolean; children: React.ReactNode }) {
  const cls = "flex min-h-10 items-center rounded-full border border-border-strong px-4 font-medium";
  if (disabled) return <span className={cn(cls, "opacity-40")} aria-disabled>{children}</span>;
  return (
    <Link href={page <= 1 ? "/account/notifications" : `/account/notifications?page=${page}`} className={cn(cls, "hover:bg-muted")}>
      {children}
    </Link>
  );
}
