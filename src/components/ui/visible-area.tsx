"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps the dialog around it inside the part of the screen the keyboard leaves
 * free (Vonscent KeyboardInset). iOS keeps `fixed` elements where they were
 * and covers their lower half. Publishes the visible area on the dialog itself
 * rather than on <html>, so a scroll does not restyle the whole page. Used
 * only while `data-keyboard` is set (sheet.tsx).
 */
export function VisibleArea() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    const dialog = ref.current?.closest<HTMLElement>("[role=dialog], [role=alertdialog]");
    if (!vv || !dialog) return;
    const measure = () => {
      dialog.style.setProperty("--vv-height", `${Math.round(vv.height)}px`);
      dialog.style.setProperty("--vv-middle", `${Math.round(vv.offsetTop + vv.height / 2)}px`);
      dialog.style.setProperty("--vv-bottom", `${Math.round(window.innerHeight - vv.offsetTop - vv.height)}px`);
    };
    measure();
    vv.addEventListener("resize", measure);
    vv.addEventListener("scroll", measure);
    return () => {
      vv.removeEventListener("resize", measure);
      vv.removeEventListener("scroll", measure);
    };
  }, []);
  return <span ref={ref} hidden />;
}
