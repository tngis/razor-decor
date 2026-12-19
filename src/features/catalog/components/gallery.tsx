"use client";

import { useState } from "react";
import { PicturePlaceholder } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { ProductImage } from "@/types/domain";

export function Gallery({ images, name, activeColor }: { images: ProductImage[]; name: string; activeColor?: string }) {
  const ordered = activeColor
    ? [...images].sort((a, b) => Number(b.colorValue === activeColor) - Number(a.colorValue === activeColor))
    : images;
  const [index, setIndex] = useState(0);
  const current = ordered[Math.min(index, ordered.length - 1)];

  if (!ordered.length) {
    return <PicturePlaceholder label="Бүтээгдэхүүний үндсэн зураг" className="aspect-square w-full" />;
  }

  return (
    <div className="flex flex-col gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current.url} alt={current.alt ?? name} className="aspect-square w-full rounded bg-muted object-cover" />
      {ordered.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto">
          {ordered.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Зураг ${i + 1}`}
              aria-current={i === index}
              className={cn("size-20 shrink-0 overflow-hidden rounded border-2", i === index ? "border-foreground" : "border-transparent")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
