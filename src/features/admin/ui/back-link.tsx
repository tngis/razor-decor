"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

let currentUrl: string | null = null;
let previousUrl: string | null = null;

/** Remembers the page before this one, for BackLink. Mounted once in the admin layout. */
export function AdminNavTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const url = search ? `${pathname}?${search}` : pathname;
    if (url === currentUrl) return;
    previousUrl = currentUrl;
    currentUrl = url;
  }, [pathname, search]);
  return null;
}

/** Whether the page before this one is `href`, whatever its filters were. */
const cameFrom = (href: string) => previousUrl?.split("?")[0] === href.split("?")[0];

/** Leaves a form for the list it belongs to: as it was, when that is where you came from. */
export function useLeaveTo(href: string) {
  const router = useRouter();
  return () => (cameFrom(href) ? router.back() : router.push(href));
}

/**
 * «← Захиалгууд» over a detail page. When the list is where you came from it
 * goes back in history, so its filters, page and scroll position return with
 * it; otherwise it is an ordinary link to the list.
 */
export function BackLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (!cameFrom(href)) return;
        e.preventDefault();
        router.back();
      }}
      className={cn("relative inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors before:absolute before:-inset-x-2 before:-inset-y-3 hover:text-foreground", className)}
    >
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
