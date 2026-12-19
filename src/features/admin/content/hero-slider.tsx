"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Container, PicturePlaceholder } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export type HeroSlideView = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  secondaryCta?: { label: string; href: string };
};

/** Shown when no slide is active, so the home page looks the same as before the hero admin existed. */
export const DEFAULT_HERO_SLIDE: HeroSlideView = {
  id: "default",
  title: "Төмөр урлал таны гэр, машинд",
  subtitle: "Өнгө, материал, хэмжээгээ сонгоод захиалаарай. Үйлдвэрээс шууд таны гарт.",
  imageUrl: null,
  ctaLabel: "Бүтээгдэхүүн үзэх",
  ctaHref: "/products",
  secondaryCta: { label: "CNC зүсвэр захиалах", href: "/cnc" },
};

const INTERVAL_MS = 6000;

/** Home page hero. Used by the storefront and by the admin preview (`preview` disables links/autoplay). */
export function HeroSlider({ slides, preview = false }: { slides: HeroSlideView[]; preview?: boolean }) {
  const list = slides.length ? slides : [DEFAULT_HERO_SLIDE];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = list[Math.min(index, list.length - 1)];

  useEffect(() => {
    if (preview || paused || list.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % list.length), INTERVAL_MS);
    return () => clearInterval(t);
  }, [preview, paused, list.length]);

  const Heading = preview ? "p" : "h1";

  return (
    <section
      className="relative bg-inverse text-inverse-foreground"
      aria-roledescription={list.length > 1 ? "carousel" : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Container className={cn("grid items-center gap-10 md:grid-cols-2", preview ? "py-8" : "py-12 md:py-16")}>
        <div className="flex flex-col gap-5" aria-live={list.length > 1 ? "polite" : undefined}>
          <Heading
            className={cn(
              "font-bold",
              preview ? "text-[32px] lg:text-[40px]" : "text-[40px] sm:text-[52px] lg:text-[61px]",
              "leading-[1.08]",
            )}
          >
            {current.title}
          </Heading>
          {current.subtitle ? (
            <p className="max-w-[480px] whitespace-pre-line text-lg leading-relaxed text-inverse-muted">{current.subtitle}</p>
          ) : null}
          {current.ctaLabel || current.secondaryCta ? (
            <div className="flex flex-wrap gap-3">
              {current.ctaLabel && current.ctaHref ? (
                preview ? (
                  <span className={buttonVariants({ variant: "inverse", size: "lg" })}>{current.ctaLabel}</span>
                ) : (
                  <Button variant="inverse" size="lg" asChild>
                    <Link href={current.ctaHref}>{current.ctaLabel}</Link>
                  </Button>
                )
              ) : null}
              {current.secondaryCta ? (
                preview ? (
                  <span className={buttonVariants({ variant: "inverse-outline", size: "lg" })}>{current.secondaryCta.label}</span>
                ) : (
                  <Button variant="inverse-outline" size="lg" asChild>
                    <Link href={current.secondaryCta.href}>{current.secondaryCta.label}</Link>
                  </Button>
                )
              ) : null}
            </div>
          ) : null}
        </div>
        {current.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current.id}
            src={current.imageUrl}
            alt=""
            className="aspect-[4/3] w-full rounded object-cover"
            fetchPriority={index === 0 && !preview ? "high" : undefined}
          />
        ) : (
          <PicturePlaceholder dark label="Онцлох бүтээгдэхүүний зураг" className="aspect-[4/3] w-full" />
        )}
      </Container>
      {list.length > 1 ? (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
          {list.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`${i + 1}-р слайд`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className={cn("h-2 rounded-full transition-all", i === index ? "w-6 bg-inverse-foreground" : "w-2 bg-inverse-muted")}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
