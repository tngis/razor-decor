"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const STORAGE_KEY = "rd-scroll-positions";
/** How long to wait for the page to grow tall enough. */
const RESTORE_TIMEOUT_MS = 1500;

const urlKey = () => window.location.pathname + window.location.search;

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function writePositions(positions: Record<string, number>) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
  } catch {
    // Private mode or quota: restoring is a convenience.
  }
}

/**
 * Open a page at its top, and come back to where you were (from Vonscent).
 *
 * iOS restores the offset at `popstate`, while the shorter product page is
 * still on screen, so going back to a long list lands at the top. Here the
 * offset of every URL is remembered and re-applied once the page is tall
 * enough. Next's own scroll-to-top can also misjudge layouts with parallel
 * slots, hence the explicit reset on a new pathname.
 */
export function ScrollReset() {
  const pathname = usePathname();
  const shownPath = useRef(pathname);
  /** Pathname a back/forward is heading to; the reset below skips it once. */
  const poppedTo = useRef<string | null>(null);

  useEffect(() => {
    const positions = readPositions();
    const previousMode = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    let saveFrame = 0;
    let writeTimer: number | undefined;
    let restoreFrame = 0;
    let restoring = false;

    const onScroll = () => {
      if (restoring || saveFrame) return;
      // Keyed now, not in the frame: the URL may change in between.
      const key = urlKey();
      saveFrame = requestAnimationFrame(() => {
        saveFrame = 0;
        if (key !== urlKey()) return;
        positions[key] = Math.round(window.scrollY);
        // Storage is synchronous: write once scrolling pauses, not every frame.
        window.clearTimeout(writeTimer);
        writeTimer = window.setTimeout(flush, 200);
      });
    };
    const flush = () => writePositions(positions);
    const cancelRestore = () => {
      cancelAnimationFrame(restoreFrame);
      restoring = false;
    };
    const restore = (target: number) => {
      cancelRestore();
      if (target <= 0) return window.scrollTo(0, 0);
      restoring = true;
      const deadline = performance.now() + RESTORE_TIMEOUT_MS;
      const tick = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (max >= target || performance.now() > deadline) {
          window.scrollTo(0, Math.min(target, max));
          restoring = false;
          return;
        }
        restoreFrame = requestAnimationFrame(tick);
      };
      restoreFrame = requestAnimationFrame(tick);
    };
    const onPop = () => {
      // An anchor on the same page is the browser's to handle.
      if (window.location.hash) return;
      poppedTo.current = window.location.pathname;
      restore(positions[urlKey()] ?? 0);
    };
    // The visitor's own gesture wins over a pending restore.
    const onGesture = () => {
      if (restoring) cancelRestore();
    };

    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!window.location.hash && (nav?.type === "reload" || nav?.type === "back_forward")) restore(positions[urlKey()] ?? 0);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", flush);
    window.addEventListener("touchstart", onGesture, { passive: true });
    window.addEventListener("wheel", onGesture, { passive: true });
    return () => {
      cancelAnimationFrame(saveFrame);
      window.clearTimeout(writeTimer);
      flush();
      cancelRestore();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("touchstart", onGesture);
      window.removeEventListener("wheel", onGesture);
      window.history.scrollRestoration = previousMode;
    };
  }, []);

  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    const popped = poppedTo.current === pathname;
    poppedTo.current = null;
    if (!popped && !window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
