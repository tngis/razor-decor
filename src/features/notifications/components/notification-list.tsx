"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isInternalHref, relativeTimeMn, safeHref } from "../lib";
import type { AppNotification } from "../types";
import { postMarkRead } from "../use-notifications";
import { NotificationIcon } from "./notification-icon";

/** Keeps the header bell in sync after changes made on the account page. */
function useRefreshAll() {
  const router = useRouter();
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["notifications"] });
    router.refresh();
  };
}

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const refresh = useRefreshAll();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled || pending}
      onClick={() =>
        start(async () => {
          try {
            await postMarkRead({ all: true });
            refresh();
          } catch {
            toast.error("Алдаа гарлаа. Дахин оролдоно уу.");
          }
        })
      }
    >
      Бүгдийг уншсан болгох
    </Button>
  );
}

export function NotificationList({ items }: { items: AppNotification[] }) {
  const router = useRouter();
  const refresh = useRefreshAll();
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());

  async function open(n: AppNotification) {
    const unread = !n.readAt && !readIds.has(n.id);
    if (unread) {
      setReadIds((s) => new Set(s).add(n.id));
      postMarkRead({ ids: [n.id] }).then(refresh, () => undefined);
    }
    const href = safeHref(n.href);
    if (!href) return;
    if (isInternalHref(href)) router.push(href);
    else window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <ul className="divide-y rounded border">
      {items.map((n) => {
        const unread = !n.readAt && !readIds.has(n.id);
        const clickable = Boolean(safeHref(n.href)) || unread;
        return (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => open(n)}
              disabled={!clickable}
              className={cn("flex w-full gap-4 p-4 text-left disabled:cursor-default", clickable && "hover:bg-muted", unread && "bg-muted/50")}
            >
              <NotificationIcon type={n.type} className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={cn(unread ? "font-semibold" : "font-medium")}>{n.title}</span>
                {n.body ? <span className="whitespace-pre-line text-sm text-muted-foreground">{n.body}</span> : null}
                <span className="text-xs text-muted-foreground" title={formatDateTime(n.createdAt)}>{relativeTimeMn(n.createdAt)}</span>
              </span>
              {unread ? <span className="mt-2 size-2 shrink-0 rounded-full bg-danger" aria-label="Уншаагүй" /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
