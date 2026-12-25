"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LiquidMetal } from "@/components/liquid-metal/liquid-metal";
import { cn } from "@/lib/utils";

export type HeroSlideView = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  /** Line drawing shown while there is no photo. */
  art?: "panel" | "cnc";
  /** The photo is dark itself: light text on it in both themes, and only a thin veil. */
  darkPhoto?: boolean;
  /** The subject reaches past the middle of the photo: the text keeps to a narrower column. */
  narrowText?: boolean;
};

/** Left card when no slide is active. */
const DEFAULT_INTRO: HeroSlideView = {
  id: "default-intro",
  title: "Төмөр урлал таны гэр, машинд",
  subtitle: "Өнгө, материал, хэмжээгээ сонгоод захиалаарай. Үйлдвэрээс шууд таны гарт.",
  imageUrl: "/hero/steel-horse.webp",
  ctaLabel: "Бүтээгдэхүүн үзэх",
  ctaHref: "/products",
  darkPhoto: true,
  narrowText: true,
};

/** Right card until a second slide is added. */
const DEFAULT_AD: HeroSlideView = {
  id: "default-cnc",
  title: "Өөрийн зургаар CNC зүсвэр",
  subtitle: "Файл эсвэл гар зургаа илгээгээд 1 ажлын өдөрт үнийн санал аваарай.",
  imageUrl: "/hero/cnc-laser.webp",
  ctaLabel: "Үнийн санал авах",
  ctaHref: "/cnc",
  darkPhoto: true,
};

/** Right card while CNC orders are switched off. */
const CUSTOM_ORDER_AD: HeroSlideView = {
  id: "default-custom",
  title: "Захиалгаар хийлгэх",
  subtitle: "Хашаа, хаалга, тусгай хэмжээний бүтээгдэхүүн болон бөөний захиалга авна.",
  imageUrl: null,
  ctaLabel: "Хүсэлт илгээх",
  ctaHref: "/custom-order",
  art: "cnc",
};

const INTERVAL_MS = 6000;

/**
 * Top of the home page: two 16:9 cards, side by side from md and stacked on a
 * phone. The first slide introduces the shop; the rest take turns in the
 * second card as adverts. Also the admin preview (`preview` drops the links
 * and the timer).
 */
export function HeroCards({ slides, cncEnabled = true, preview = false }: { slides: HeroSlideView[]; cncEnabled?: boolean; preview?: boolean }) {
  const intro = slides[0] ?? DEFAULT_INTRO;
  const ads = slides.length > 1 ? slides.slice(1) : [cncEnabled ? DEFAULT_AD : CUSTOM_ORDER_AD];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const at = Math.min(index, ads.length - 1);

  useEffect(() => {
    if (preview || paused || ads.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % ads.length), INTERVAL_MS);
    return () => clearInterval(t);
  }, [preview, paused, ads.length]);

  return (
    <div className="grid gap-3 md:grid-cols-2 md:gap-5">
      <HeroCard slide={intro} preview={preview} heading="h1" />
      <div
        className="relative min-w-0"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <HeroCard key={ads[at].id} slide={ads[at]} preview={preview} />
        {ads.length > 1 ? (
          <div className="absolute bottom-1 right-2 flex">
            {ads.map((s, i) => (
              <button key={s.id} type="button" aria-label={`${i + 1}-р сурталчилгаа`} aria-current={i === at} onClick={() => setIndex(i)} className="grid h-9 min-w-6 place-items-center">
                <span className={cn("h-2 rounded-full transition-all", i === at ? "w-6 bg-foreground" : "w-2 bg-foreground/35")} />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The admin writes on the card itself: these fields stand in the place of its words, the empty ones too. */
export type HeroCardFields = { title: React.ReactNode; subtitle: React.ReactNode; ctaLabel: React.ReactNode };

/** Sizes follow the card's own width (cqw), so it reads the same in a phone column and in the admin preview. */
export function HeroCard({ slide, preview, heading, fields }: { slide: HeroSlideView; preview?: boolean; heading?: "h1"; fields?: HeroCardFields }) {
  const Heading = preview ? "p" : (heading ?? "h2");
  const card = cn("group @container relative block aspect-video min-w-0 animate-fade-in overflow-hidden rounded-lg bg-muted text-foreground", slide.darkPhoto && "dark");
  const body = (
    <>
      {slide.imageUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.imageUrl} alt="" className="absolute inset-0 size-full object-cover" fetchPriority={heading && !preview ? "high" : undefined} />
          {/* The veil takes the theme's own background, so the text is readable and the card stays light or dark with the page. */}
          <span
            className={cn("absolute inset-0 bg-linear-to-r", slide.darkPhoto ? "from-background/75 via-background/35 via-45% to-transparent to-65%" : "from-background/92 via-background/70 to-background/5")}
            aria-hidden
          />
        </>
      ) : (
        <HeroArt kind={slide.art ?? "panel"} />
      )}
      <div className={cn("relative flex h-full flex-col justify-center gap-[clamp(8px,2.4cqw,18px)] pl-[clamp(16px,6cqw,52px)]", slide.narrowText ? "w-[52%]" : "w-[57%]")}>
        <Heading className={cn(!fields && "line-clamp-3", "text-[clamp(20px,6.2cqw,50px)] font-bold leading-[1.1]")}>{fields?.title ?? slide.title}</Heading>
        {slide.subtitle || fields ? (
          // The clamp first: after `hidden` it would take that away (tailwind-merge).
          <p className={cn(!fields && "line-clamp-3", "hidden whitespace-pre-line text-pretty text-[clamp(13px,2.4cqw,18px)] leading-normal text-subtle-foreground @sm:block")}>
            {fields?.subtitle ?? slide.subtitle}
          </p>
        ) : null}
        {(slide.ctaLabel && slide.ctaHref) || fields ? (
          <span
            className={cn(
              "relative isolate mt-[1cqw] inline-flex h-[clamp(36px,7cqw,48px)] w-fit items-center gap-1.5 whitespace-nowrap rounded btn-silver px-[clamp(10px,3cqw,24px)] text-[clamp(12px,2.2cqw,15px)] @sm:gap-2 font-semibold transition-[background-position] duration-700",
              !slide.ctaLabel && "opacity-70 max-md:hidden",
            )}
          >
            <LiquidMetal />
            {fields?.ctaLabel ?? slide.ctaLabel} <ArrowRight className="size-4 shrink-0" aria-hidden />
          </span>
        ) : null}
      </div>
    </>
  );
  return slide.ctaHref && !preview ? (
    <Link href={slide.ctaHref} className={card}>
      {body}
    </Link>
  ) : (
    <div className={card}>{body}</div>
  );
}

const TEETH = Array.from({ length: 12 }, (_, i) => i * 30);

/** What the workshop makes, as a drawing: a fence panel, or a part under the CNC cutter. */
function HeroArt({ kind }: { kind: "panel" | "cnc" }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="absolute right-[5%] top-1/2 h-[62%] -translate-y-1/2 text-foreground/30" aria-hidden>
      {kind === "panel" ? (
        <>
          {/* Fence panel: spear-topped bars between two rails, a row of rings under the top one. */}
          {[20, 52, 84, 116, 148, 180].map((x) => (
            <g key={x}>
              <path d={`M${x} 8l7 14-7 10-7-10Z`} className="fill-foreground/8" />
              <path d={`M${x} 32v160`} />
            </g>
          ))}
          {[36, 68, 100, 132, 164].map((x) => (
            <circle key={x} cx={x} cy="66" r="14" />
          ))}
          <path d="M6 44h188v8H6ZM6 80h188v8H6ZM6 164h188v8H6Z" className="fill-foreground/8" />
          <path d="m100 96 28 30-28 30-28-30Z" className="fill-foreground/8" />
          <circle cx="100" cy="126" r="10" />
        </>
      ) : (
        <>
          <g className="fill-foreground/8">
            {TEETH.map((a) => (
              <rect key={a} x="90" y="30" width="20" height="18" rx="2" transform={`rotate(${a} 100 104)`} />
            ))}
            <circle cx="100" cy="104" r="58" />
          </g>
          <circle cx="100" cy="104" r="20" />
          {TEETH.filter((a) => a % 60 === 0).map((a) => (
            <circle key={a} cx="100" cy="65" r="7" transform={`rotate(${a} 100 104)`} />
          ))}
          {/* The cut still to be made, and the cutter on it. */}
          <circle cx="100" cy="104" r="88" strokeDasharray="5 7" />
          <path d="M92 0h16v8l-8 8-8-8Z" className="fill-foreground/40" />
        </>
      )}
    </svg>
  );
}
