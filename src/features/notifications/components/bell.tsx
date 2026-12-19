"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatBadge, isInternalHref, relativeTimeMn, safeHref } from "../lib";
import type { AppNotification } from "../types";
import { useMarkRead, useNotifications } from "../use-notifications";
import { NotificationIcon } from "./notification-icon";

/** Header bell for signed-in users. Renders nothing until the feed loads, or when the `notifications` flag is off. */
export function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data, isError } = useNotifications(userId);
  const markRead = useMarkRead(userId);

  if (!data || !data.enabled) return null;
  const badge = formatBadge(data.unread);

  function openItem(n: AppNotification) {
    if (!n.readAt) markRead.mutate({ ids: [n.id] });
    setOpen(false);
    const href = safeHref(n.href);
    if (!href) return;
    if (isInternalHref(href)) router.push(href);
    else window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={data.unread > 0 ? `Мэдэгдэл, уншаагүй ${data.unread}` : "Мэдэгдэл"}
          className="relative flex size-11 items-center justify-center rounded hover:bg-muted"
        >
          <Bell className="size-[22px]" strokeWidth={1.8} />
          {badge ? (
            <span className="absolute right-1 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold text-white">
              {badge}
            </span>
          ) : null}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 flex max-h-[min(560px,80vh)] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded border bg-background shadow-lg"
        >
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <h2 className="font-semibold">Мэдэгдэл</h2>
            {data.unread > 0 ? (
              <button
                type="button"
                onClick={() => markRead.mutate({ all: true })}
                disabled={markRead.isPending}
                className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
              >
                Бүгдийг уншсан болгох
              </button>
            ) : null}
          </div>
          <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
            {data.items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => openItem(n)}
                  className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-muted", !n.readAt && "bg-muted/50")}
                >
                  <NotificationIcon type={n.type} className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={cn("text-sm", n.readAt ? "font-medium" : "font-semibold")}>{n.title}</span>
                    {n.body ? <span className="line-clamp-2 text-sm text-muted-foreground">{n.body}</span> : null}
                    <span className="text-xs text-muted-foreground">{relativeTimeMn(n.createdAt)}</span>
                  </span>
                  {!n.readAt ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-danger" aria-label="Уншаагүй" /> : null}
                </button>
              </li>
            ))}
          </ul>
          {!data.items.length ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Одоогоор мэдэгдэл алга</p> : null}
          {isError ? <p className="px-4 py-2 text-xs text-danger">Шинэчлэхэд алдаа гарлаа</p> : null}
          <Link
            href="/account/notifications"
            onClick={() => setOpen(false)}
            className="border-t px-4 py-3 text-center text-sm font-semibold hover:bg-muted"
          >
            Бүх мэдэгдэл
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
