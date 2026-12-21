"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

/**
 * Light ↔ dark switch (vonscent-ийн ThemeSwitcher). next-themes нэг түлхүүрт
 * хадгалдаг тул админд сонгосон загвар дэлгүүрт ч хэрэгжинэ.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const reduce = useReducedMotion();
  // false on the server and during hydration, true after — no theme flash mismatch.
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false);

  const dark = mounted && resolvedTheme === "dark";
  const Icon = dark ? Moon : Sun;

  /** Шинэ загвар товчноос дугуйлан тэлж нээгдэнэ (View Transitions API).
   *  Дэмжихгүй browser эсвэл reduced motion үед шууд солигдоно. */
  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const next = dark ? "light" : "dark";
    if (reduce || !document.startViewTransition) {
      setTheme(next);
      return;
    }

    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;

    // transition-colors-тай элементүүд дугуй тэлэх зуур хагас өнгөтэй
    // анивчихгүйн тулд шилжилт дуустал бүх CSS transition-ийг унтраана.
    const freeze = document.createElement("style");
    freeze.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.appendChild(freeze);

    const transition = document.startViewTransition(() => {
      // next-themes class-аа effect дотор солих тул snapshot-оос өмнө гараар солино.
      root.classList.remove("light", "dark");
      root.classList.add(next);
      root.style.colorScheme = next;
      flushSync(() => setTheme(next));
    });

    void transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 600,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
          fill: "both",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    });

    void transition.finished.finally(() => freeze.remove());
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Бараан горим"
      title={dark ? "Бараан горим" : "Цайвар горим"}
      onClick={toggle}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-foreground/20 bg-foreground/15 p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground",
        dark ? "justify-end" : "justify-start",
        className,
      )}
    >
      <motion.span
        layout={!reduce}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className="pointer-events-none relative inline-flex size-5.5 items-center justify-center overflow-hidden rounded-full bg-background text-foreground shadow-sm"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={dark ? "moon" : "sun"}
            initial={reduce ? false : { rotate: -90, scale: 0.4, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduce ? undefined : { rotate: 90, scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="inline-flex"
          >
            <Icon className="size-3.5" strokeWidth={2.25} />
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </button>
  );
}
