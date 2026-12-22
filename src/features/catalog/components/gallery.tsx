"use client";

import { useEffect, useRef, useState } from "react";
import { PicturePlaceholder } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types/domain";

/**
 * Product photos: swiped on a phone, picked from the thumbnails anywhere.
 * Native scroll snapping, so the swipe has the platform's own feel and needs
 * no library. Choosing a colour slides to that colour's photo.
 */
export function Gallery({ images, name, activeColor }: { images: ProductImage[]; name: string; activeColor?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // The colour selected at first leads, so the opening photo is right without
  // scrolling. The order then stays put: reshuffling moved photos underfoot.
  const [ordered] = useState(() =>
    activeColor ? [...images].sort((a, b) => Number(b.colorValue === activeColor) - Number(a.colorValue === activeColor)) : images,
  );

  const show = (i: number) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduce ? "instant" : "smooth" });
  };

  const shownColor = useRef(activeColor);
  useEffect(() => {
    if (shownColor.current === activeColor) return;
    shownColor.current = activeColor;
    const i = activeColor ? ordered.findIndex((img) => img.colorValue === activeColor) : -1;
    if (i >= 0) show(i);
  }, [activeColor, ordered]);

  if (!ordered.length) {
    return <PicturePlaceholder label="Бүтээгдэхүүний үндсэн зураг" className="aspect-square w-full bg-photo text-photo-foreground" />;
  }
  const many = ordered.length > 1;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="relative">
        <div
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.min(ordered.length - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))));
          }}
          role="group"
          aria-roledescription="carousel"
          aria-label={`${name}, зургууд`}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded bg-photo [scrollbar-width:none]"
        >
          {ordered.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.url}
              src={img.url}
              alt={img.alt ?? (many ? `${name} ${i + 1}` : name)}
              loading={i ? "lazy" : "eager"}
              fetchPriority={i ? undefined : "high"}
              decoding="async"
              draggable={false}
              aria-hidden={i !== index}
              className="aspect-square w-full shrink-0 snap-center snap-always object-cover"
            />
          ))}
        </div>
        {many ? (
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold tabular-nums text-white" aria-hidden>
            {index + 1}/{ordered.length}
          </span>
        ) : null}
      </div>
      {many ? (
        <div className="flex gap-2 overflow-x-auto">
          {ordered.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => show(i)}
              aria-label={`Зураг ${i + 1}`}
              aria-current={i === index}
              className={cn("size-20 shrink-0 overflow-hidden rounded border-2", i === index ? "border-foreground" : "border-transparent")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" loading="lazy" decoding="async" className="size-full bg-photo object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
