import { formatDate } from "@/lib/format";

/** Badge text: hidden at 0, capped at "99+". */
export function formatBadge(unread: number): string | null {
  if (!Number.isFinite(unread) || unread <= 0) return null;
  return unread > 99 ? "99+" : String(Math.floor(unread));
}

/** "дөнгөж сая", "5 минутын өмнө", "3 цагийн өмнө", "өчигдөр", "4 өдрийн өмнө", then a date. */
export function relativeTimeMn(value: string | Date, now: Date = new Date()): string {
  const diff = Math.max(0, now.getTime() - new Date(value).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "дөнгөж сая";
  if (min < 60) return `${min} минутын өмнө`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} цагийн өмнө`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "өчигдөр";
  if (days < 7) return `${days} өдрийн өмнө`;
  return formatDate(value);
}

/** Only same-site paths and https links are followed. */
export function isInternalHref(href: string) {
  return href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\");
}

export function safeHref(href: string | null): string | null {
  if (!href) return null;
  if (isInternalHref(href)) return href;
  return /^https:\/\//i.test(href) ? href : null;
}
