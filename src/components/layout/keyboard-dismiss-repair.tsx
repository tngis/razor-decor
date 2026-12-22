"use client";

import { useEffect } from "react";
import { isTextField, keyboardOpen } from "@/lib/keyboard";

/** The keyboard's closing animation takes about 250ms. */
const SETTLE_MS = 300;
const RETRY_MS = 120;
const MAX_NUDGES = 4;
/** No keyboard by now means a hardware one, or a focus that did not open it. */
const OPEN_TIMEOUT_MS = 900;

/**
 * Keeps bottom bars («Сагслах», «Төлбөр төлөх») from hanging mid-screen once
 * the keyboard closes.
 *
 * iOS 26 does not fully restore the visual viewport (`offsetTop` stays above
 * 0), and only recomputes on scroll. Two measures:
 * - `data-keyboard` is on <html> from focus until the viewport has settled.
 *   The bars are hidden meanwhile (`in-data-keyboard:hidden`), so they are
 *   never seen out of place, and are laid out afresh when they return. Sticky
 *   content also drops its transitions, which would compete with the
 *   keyboard's own animation.
 * - After closing, the page is nudged by 1px and back until `offsetTop` is 0.
 *   The two steps are a frame apart: within one frame they can cancel out
 *   before WebKit sees them.
 */
export function KeyboardDismissRepair() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !window.matchMedia("(pointer: coarse)").matches) return;
    const root = document.documentElement;
    let timer: number | undefined;
    let frame = 0;
    let lastHeight = vv.height;

    const cancel = () => {
      window.clearTimeout(timer);
      // A pending second step still runs, or the page would stay 1px off.
    };
    const nudge = () => {
      if (frame) return;
      const step = window.scrollY > 0 ? -1 : 1;
      window.scrollBy({ top: step, behavior: "instant" });
      frame = requestAnimationFrame(() => {
        frame = 0;
        window.scrollBy({ top: -step, behavior: "instant" });
      });
    };
    const settle = (left: number) => {
      nudge();
      timer = window.setTimeout(() => {
        // Zoomed in by hand, an offset is legitimate.
        if (left > 1 && vv.offsetTop > 1 && vv.scale < 1.01) settle(left - 1);
        else delete root.dataset.keyboard;
      }, RETRY_MS);
    };
    const closed = () => {
      cancel();
      timer = window.setTimeout(() => settle(MAX_NUDGES), SETTLE_MS);
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!isTextField(e.target)) return;
      cancel();
      root.dataset.keyboard = "";
      timer = window.setTimeout(() => {
        if (!keyboardOpen(vv)) delete root.dataset.keyboard;
      }, OPEN_TIMEOUT_MS);
    };
    // Moving to another field fires focusin right after, which cancels this.
    const onFocusOut = (e: FocusEvent) => {
      if (isTextField(e.target)) closed();
    };
    // Android's back gesture closes the keyboard while the field keeps focus,
    // and a tap on that field opens it again without a focusin.
    const onResize = () => {
      const grown = vv.height - lastHeight;
      lastHeight = vv.height;
      if (grown > 100 && !keyboardOpen(vv)) closed();
      else if (grown < 0 && keyboardOpen(vv) && isTextField(document.activeElement)) {
        cancel();
        root.dataset.keyboard = "";
      }
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    vv.addEventListener("resize", onResize);
    return () => {
      cancel();
      delete root.dataset.keyboard;
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      vv.removeEventListener("resize", onResize);
    };
  }, []);
  return null;
}
