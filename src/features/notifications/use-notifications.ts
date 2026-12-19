"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NotificationFeed } from "./types";

export const notificationsKey = (userId: string | null | undefined) => ["notifications", userId ?? "anon"] as const;

class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

async function fetchFeed(): Promise<NotificationFeed> {
  const res = await fetch("/api/notifications?limit=10", { cache: "no-store" });
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

export async function postMarkRead(body: { ids: string[] } | { all: true }) {
  const res = await fetch("/api/notifications/read", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new HttpError(res.status);
}

/** Bell feed: light polling (60s while the tab is visible) plus a refetch on window focus. */
export function useNotifications(userId: string | null | undefined) {
  return useQuery({
    queryKey: notificationsKey(userId),
    queryFn: fetchFeed,
    enabled: Boolean(userId),
    staleTime: 30_000,
    refetchInterval: (q) => (q.state.data?.enabled === false || q.state.error ? false : 60_000),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: (count, err) => !(err instanceof HttpError && (err.status === 401 || err.status === 404)) && count < 2,
  });
}

/** Mark read with an optimistic update of the cached feed. */
export function useMarkRead(userId: string | null | undefined) {
  const qc = useQueryClient();
  const key = notificationsKey(userId);
  return useMutation({
    mutationFn: postMarkRead,
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<NotificationFeed>(key);
      if (prev?.enabled) {
        const now = new Date().toISOString();
        const hit = (id: string) => "all" in body || body.ids.includes(id);
        const items = prev.items.map((n) => (!n.readAt && hit(n.id) ? { ...n, readAt: now } : n));
        const changed = prev.items.filter((n) => !n.readAt && hit(n.id)).length;
        qc.setQueryData<NotificationFeed>(key, { ...prev, items, unread: "all" in body ? 0 : Math.max(0, prev.unread - changed) });
      }
      return { prev };
    },
    onError: (_e, _b, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
