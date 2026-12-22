"use client";

import { Saira_Stencil_One } from "next/font/google";
import { Sparkles } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { LogoPresetIcon } from "./logo-icons";

/** What sits in the logo spot: an uploaded image, a ready-made icon, or a stand-in for one described in words. */
export type PlateLogo =
  | { type: "image"; url: string }
  | { type: "preset"; id: string }
  | { type: "text" };

/** The cut-out digits on the real plate are a bold stencil face. */
const stencil = Saira_Stencil_One({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const FALLBACK_BG = "#0b0b0b";

/** First hex colour in a swatch (a plain colour or a gradient). */
function firstHex(swatch: string): string | null {
  const m = swatch.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return `#${h}`;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Plate face from the colour option's own swatch; whether it is a light face (for the frame and sheen). */
export function plateFace(swatch: string | null | undefined) {
  if (!swatch) return { bg: FALLBACK_BG, light: false };
  const hex = firstHex(swatch);
  return { bg: swatch, light: hex ? luminance(hex) > 0.55 : false };
}

/** «20 × 6 см» → 20/6. Falls back to the real plate's ~10:3. */
export function plateAspect(size: string | undefined): number {
  const nums =
    (size ?? "")
      .match(/\d+(?:[.,]\d+)?/g)
      ?.map((n) => Number(n.replace(",", "."))) ?? [];
  if (nums.length >= 2 && nums[0] > 0 && nums[1] > 0) {
    const r = Math.max(nums[0], nums[1]) / Math.min(nums[0], nums[1]);
    if (r >= 1.5 && r <= 6) return r;
  }
  return 10 / 3;
}

export const MAIN_PLACEHOLDER = "99112233";

/** Frame width and side padding, in % of the plate's width. */
const FRAME = 1.5;
const PAD_X = 4.5;
/** Average advance of a Saira Stencil glyph, in em (measured: digits ~0.63). */
const GLYPH_WIDTH = 0.63;
/** Room for descenders (g, y, _) and ascenders (d, l) in the top line. */
const TOP_LEADING = 1.3;
const NUMBER_LEADING = 1;

/**
 * Holographic (chameleon) film, as on the real plate: warm on the left edge,
 * green-teal across the middle, blue to violet on the right. The film is three
 * times wider than the text so sliding it shifts the colours; the violet end is
 * what you see from the side.
 */
const HOLO =
  "linear-gradient(100deg, #ff9a6b 0%, #ffd66e 10%, #7cf0a6 22%, #3fe0b8 32%, #3cc9de 42%, #5aa2ff 54%, #8f86ff 64%, #c08bff 74%, #ff8fd8 84%, #ff9a6b 100%)";

const MAX_TILT = 14;

/**
 * Tilt and colour shift that follow the page: scrolling flicks the plate back
 * or forward a few degrees and it springs flat again; a mouse over it tilts it
 * like holding it in hand. The more it leans, the further the film slides
 * towards violet. Written straight to CSS variables in a rAF loop that stops
 * when the plate is at rest, so it costs nothing while idle and never
 * re-renders React.
 */
function useHoloMotion(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rx = 0;
    let ry = 0;
    let kickX = 0; // from scrolling
    let pointer: { x: number; y: number } | null = null;
    let lastY = window.scrollY;
    let raf = 0;

    const frame = () => {
      raf = 0;
      const y = window.scrollY;
      const v = y - lastY;
      lastY = y;
      kickX = Math.max(-MAX_TILT, Math.min(MAX_TILT, kickX * 0.86 - v * 0.35));
      const targetX = pointer ? pointer.y * -MAX_TILT * 0.7 + kickX : kickX;
      const targetY = pointer ? pointer.x * MAX_TILT : Math.sin(y / 260) * 4;
      rx += (targetX - rx) * 0.14;
      ry += (targetY - ry) * 0.14;

      const lean = Math.min(1, Math.hypot(rx, ry) / MAX_TILT);
      // Base drift with the page, then slide towards violet as it leans.
      const holo = 30 + Math.sin(y / 200) * 10 + ry * 1.2 + lean * 38;
      el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      el.style.setProperty("--holo", `${holo.toFixed(1)}%`);
      el.style.setProperty("--sheen", `${(50 + ry * 3 - rx * 2).toFixed(1)}%`);
      el.style.setProperty("--lean", lean.toFixed(3));

      const moving =
        Math.abs(v) > 0.1 ||
        Math.abs(targetX - rx) > 0.05 ||
        Math.abs(targetY - ry) > 0.05 ||
        pointer;
      if (moving) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = el.getBoundingClientRect();
      pointer = {
        x: (e.clientX - b.left) / b.width - 0.5,
        y: (e.clientY - b.top) / b.height - 0.5,
      };
      wake();
    };
    const onLeave = () => {
      pointer = null;
      wake();
    };

    window.addEventListener("scroll", wake, { passive: true });
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    wake();
    return () => {
      window.removeEventListener("scroll", wake);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref]);
}

/**
 * The size above is an estimate from an average glyph; wide letters (W, M) run
 * longer. After layout, measure the real width and shrink to fit, through a CSS
 * variable so React's own style stays untouched. Everything is in cqw, so the
 * ratio holds at any screen width; it is measured again once the font loads.
 */
function useShrinkToFit(
  ref: React.RefObject<HTMLSpanElement | null>,
  deps: unknown[],
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const box = el.closest<HTMLElement>("[data-plate-face]");
      const row = el.parentElement;
      if (!box || !row) return;
      el.style.setProperty("--shrink", "1");
      const cs = getComputedStyle(box);
      const logo = row.querySelector("[data-plate-logo]");
      const logoW = logo
        ? logo.getBoundingClientRect().width +
          parseFloat(getComputedStyle(row).columnGap || "0")
        : 0;
      const room =
        box.clientWidth -
        parseFloat(cs.paddingLeft) -
        parseFloat(cs.paddingRight) -
        logoW;
      const need = el.scrollWidth;
      el.style.setProperty(
        "--shrink",
        need > room && need > 0 ? (room / need).toFixed(4) : "1",
      );
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Approximate plate preview, rendered from the same inputs the factory
 * receives: an optional top line (logo and/or short text, like an Instagram
 * handle) above the big stencil-cut number. What is missing shows as a grey sample so
 * it is obvious what is still to be filled in.
 */
export function PlatePreview({
  swatch,
  aspect = 10 / 3,
  mainText,
  sample,
  subText,
  logo,
  layout = "top",
  className,
}: {
  swatch?: string | null;
  aspect?: number;
  mainText: string;
  /** A phone number: the digits not typed yet are shown from it, so the plate always holds all eight. */
  sample?: string;
  subText?: string;
  logo?: PlateLogo | null;
  /** «top»: logo in the top line before the text; «left»: logo beside the number. */
  layout?: "left" | "top";
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  useHoloMotion(stage);

  const face = plateFace(swatch);
  const main = mainText.trim();
  /** Not typed yet: grey, after what is. */
  const rest = sample ? sample.slice(main.length) : main ? "" : MAIN_PLACEHOLDER;
  const shown = main + rest;
  const sub = subText?.trim() ?? "";
  const topLogo = !!logo && layout === "top";
  const sideLogo = !!logo && layout === "left";
  const gradId = `holo${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const hasTop = Boolean(sub || topLogo);

  // Everything in cqw (1% of the plate's width). The number takes whatever the
  // width and height leave after the frame and the top line, so it never runs
  // into the frame whichever size or text length is chosen.
  const innerH = 100 / aspect - 2 * FRAME;
  const innerW = 100 - 2 * FRAME - 2 * PAD_X;
  const topFont = hasTop ? Math.min(5.4, innerH * 0.17) : 0;
  const topRow = topFont * TOP_LEADING;
  const gap = hasTop ? innerH * 0.02 : 0;
  const byHeight = (innerH * 0.94 - topRow - gap) / NUMBER_LEADING;
  const byWidth =
    (innerW * (sideLogo ? 0.78 : 1)) / (shown.length * GLYPH_WIDTH);
  const fit = Math.max(4, Math.min(byHeight, byWidth));
  useShrinkToFit(numberRef, [
    shown,
    fit,
    logo?.type,
    logo && "id" in logo ? logo.id : null,
    layout,
  ]);

  const holoText: React.CSSProperties = {
    backgroundImage: HOLO,
    backgroundSize: "300% 100%",
    backgroundPosition: "var(--holo, 30%) 50%",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
  };

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-lg bg-muted",
        className,
      )}
    >
      <div
        ref={stage}
        className="w-full max-w-[560px]"
        style={{ perspective: "900px", containerType: "inline-size" }}
      >
        {/* Shared holographic gradient for line-icon logos. Hidden but rendered: a display:none <svg> would drop its gradient. */}
        <svg width="0" height="0" className="absolute" aria-hidden>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7cf0a6" />
              <stop offset="0.5" stopColor="#3cc9de" />
              <stop offset="1" stopColor="#8f86ff" />
            </linearGradient>
          </defs>
        </svg>
        <div
          className="relative rounded-[1.4cqw] shadow-[0_0_0_0.15cqw_rgba(0,0,0,0.8),0_14px_30px_rgba(0,0,0,0.28)] will-change-transform"
          style={{
            aspectRatio: aspect,
            padding: `${FRAME}cqw`,
            transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))",
            transformStyle: "preserve-3d",
            // Braided edging of the real frame.
            background: face.light
              ? "linear-gradient(180deg,rgba(255,255,255,0.5),rgba(0,0,0,0.12)), repeating-linear-gradient(135deg,#b9b9b4 0 0.3cqw,#e2e2de 0.3cqw 0.6cqw)"
              : // Lit from above: the braid catches light at the top edge and falls off below,
                // so it reads as a raised rim against the black face, not as more black.
                "linear-gradient(180deg,rgba(255,255,255,0.10),rgba(255,255,255,0.02) 55%,rgba(0,0,0,0.2)), repeating-linear-gradient(135deg,#0a0a0a 0 0.3cqw,#333331 0.3cqw 0.6cqw)",
          }}
          role="img"
          aria-label={`Хавтангийн preview: ${main || "бичвэргүй"}${sub ? `, ${sub}` : ""}`}
        >
          <div
            className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[0.9cqw] shadow-[inset_0_0_0_0.15cqw_rgba(0,0,0,0.9),inset_0_0.3cqw_1cqw_rgba(0,0,0,0.55)]"
            data-plate-face
            style={{ background: face.bg, paddingInline: `${PAD_X}cqw` }}
          >
            {/* One block, centred, so the gaps left and right are always equal;
                the top line starts where the number starts, as on the real plate. */}
            <div
              className="flex min-w-0 max-w-full flex-col items-start"
              style={{ gap: `${gap}cqw` }}
            >
              {hasTop ? (
                <div
                  className="flex min-w-0 max-w-full items-center"
                  style={{
                    gap: `${topFont * 0.35}cqw`,
                    height: `${topRow}cqw`,
                  }}
                >
                  {topLogo && logo ? (
                    <LogoMark
                      logo={logo}
                      size={topFont * 1.15}
                      gradId={gradId}
                    />
                  ) : null}
                  {sub ? (
                    <span
                      className="truncate font-sans font-bold"
                      style={{
                        ...holoText,
                        fontSize: `${topFont}cqw`,
                        lineHeight: TOP_LEADING,
                      }}
                    >
                      {sub}
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="flex min-w-0 items-center gap-[2cqw]">
                {sideLogo && logo ? (
                  <LogoMark logo={logo} size={fit * 0.8} gradId={gradId} />
                ) : null}
                <span
                  className={cn(
                    stencil.className,
                    "block whitespace-nowrap tracking-[0.01em]",
                  )}
                  ref={numberRef}
                  style={{
                    fontSize: `calc(${fit}cqw * var(--shrink, 1))`,
                    lineHeight: NUMBER_LEADING,
                  }}
                >
                  {/* The film is sized by all the characters, so its colours do not jump as digits are added. */}
                  <span style={{ ...holoText, backgroundSize: `${(shown.length * GLYPH_WIDTH * 3).toFixed(2)}em 100%` }}>{main}</span>
                  {rest ? <span style={{ color: face.light ? "#aeaea9" : "#50504d" }}>{rest}</span> : null}
                </span>
              </div>
            </div>

            {/* Light catching the film: a soft band that slides as the plate turns. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 mix-blend-screen"
              style={{
                background:
                  "linear-gradient(105deg, transparent calc(var(--sheen, 50%) - 18%), rgba(255,255,255,0.10) var(--sheen, 50%), transparent calc(var(--sheen, 50%) + 18%))",
                opacity: "calc(0.4 + var(--lean, 0) * 0.6)",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The logo at a given height (in cqw). */
function LogoMark({
  logo,
  size,
  gradId,
}: {
  logo: PlateLogo;
  size: number;
  gradId: string;
}) {
  const style = { height: `${size}cqw` };
  if (logo.type === "image")
    return (
      <ImageLogo key={logo.url} url={logo.url} size={size} gradId={gradId} />
    );
  if (logo.type === "preset") {
    return (
      <span
        data-plate-logo
        className="flex shrink-0"
        style={{ ...style, width: style.height }}
      >
        <LogoPresetIcon
          id={logo.id}
          stroke={`url(#${gradId})`}
          className="size-full"
        />
      </span>
    );
  }
  // Described in words: a dashed stand-in, so the layout is right while the logo itself is still to be made.
  return (
    <span
      data-plate-logo
      className="flex shrink-0 items-center justify-center rounded-[18%] border border-dashed border-white/45"
      style={{ ...style, width: style.height }}
    >
      <Sparkles className="size-[60%]" stroke={`url(#${gradId})`} aria-hidden />
    </span>
  );
}

/**
 * Any picture can be uploaded (staff redraw it as SVG), so it may be a wide
 * photo, or a HEIC this browser cannot show: cap the width, and fall back to
 * the stand-in when it does not load.
 */
function ImageLogo({
  url,
  size,
  gradId,
}: {
  url: string;
  size: number;
  gradId: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return <LogoMark logo={{ type: "text" }} size={size} gradId={gradId} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-plate-logo
      src={url}
      alt=""
      onError={() => setFailed(true)}
      className="w-auto shrink-0 rounded-[8%] object-contain"
      style={{ height: `${size}cqw`, maxWidth: `${size * 2}cqw` }}
    />
  );
}
