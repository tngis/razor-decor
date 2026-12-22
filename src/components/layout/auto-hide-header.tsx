"use client";

import { useEffect, useState } from "react";
import { isTextField } from "@/lib/keyboard";
import { cn } from "@/lib/utils";

/** Long enough for the keyboard to slide away before the header returns. */
const RETURN_MS = 450;

/**
 * Sticky header that slides away on scroll down and comes back on scroll up
 * (Vonscent site-header). On a phone it also steps aside while a text field
 * has focus: with the keyboard up there is barely half a screen left, and that
 * belongs to what is being typed (e.g. the plate preview).
 *
 * The state is published as `data-header-hidden` on <html>, so sticky content
 * below can follow it through `--header-offset` (globals.css).
 */
export function AutoHideHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  const [scrolledAway, setScrolledAway] = useState(false);
  const [typing, setTyping] = useState(false);
  const hidden = scrolledAway || typing;

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const diff = y - lastY;
      lastY = y;
      if (y < 80) return setScrolledAway(false);
      // A jump longer than the screen is the browser restoring a position, not a gesture.
      if (Math.abs(diff) > window.innerHeight) return;
      if (diff > 6) setScrolledAway(true);
      else if (diff < -6) setScrolledAway(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const phone = window.matchMedia("(max-width: 767px)");
    const onIn = (e: FocusEvent) => {
      if (phone.matches && isTextField(e.target) && !e.target.closest("header, [role=dialog]")) {
        setTyping(true);
      }
    };
    let timer: number | undefined;
    // focusout fires before focus lands on the next field: check once it settles.
    const onOut = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!isTextField(document.activeElement)) setTyping(false);
      }, RETURN_MS);
    };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.headerHidden = hidden ? "true" : "false";
    return () => {
      delete document.documentElement.dataset.headerHidden;
    };
  }, [hidden]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-transform duration-300 ease-out will-change-transform in-data-keyboard:transition-none motion-reduce:transition-none",
        hidden && "-translate-y-full",
        className,
      )}
    >
      {children}
    </header>
  );
}
