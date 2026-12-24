"use client";

import { createContext, useContext, useLayoutEffect, useRef } from "react";
import type { LiquidKind } from "./engine";

const LiquidMetalContext = createContext(false);

/**
 * Turns the liquid metal on for everything inside: the shop and the sign-in
 * pages. The admin has no provider, so its many buttons stay plain silver.
 */
export function LiquidMetalProvider({ children }: { children: React.ReactNode }) {
  return <LiquidMetalContext value>{children}</LiquidMetalContext>;
}

type Engine = typeof import("./engine");

/** Kept once loaded: from then on a new button has its metal before the browser paints it. */
let loaded: Engine | undefined;

/** The first ones wait for a quiet moment, each for its own: the page's start matters more. Safari has no idle callback. */
const whenIdle = (run: () => void) => void ("requestIdleCallback" in window ? window.requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run));

/**
 * Covers its parent with liquid metal. The parent needs `relative isolate` and
 * a plain look of its own: that is what shows until the engine is loaded, and
 * for good where WebGL is missing.
 */
export function LiquidMetal({ kind = "fill" }: { kind?: LiquidKind }) {
  const on = useContext(LiquidMetalContext);
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!on || !canvas) return;
    let remove: (() => void) | undefined;
    let gone = false;
    const add = (engine: Engine, late: boolean) => {
      loaded = engine;
      if (!gone) remove = engine.getEngine()?.add(canvas, kind, late);
    };
    if (loaded) add(loaded, false);
    // A failed download leaves the plain look; the next button tries again.
    else import("./engine").then((engine) => whenIdle(() => add(engine, true)), () => undefined);
    return () => {
      gone = true;
      remove?.();
    };
  }, [on, kind]);

  return on ? <canvas ref={ref} width={0} height={0} className="liquid" aria-hidden /> : null;
}
