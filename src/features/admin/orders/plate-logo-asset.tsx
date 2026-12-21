"use client";

import { Download } from "lucide-react";
import { useRef } from "react";
import { LogoPresetIcon } from "@/features/plate/logo-icons";
import { presetLabel } from "@/features/plate/logo-presets";
import type { PlateCustomization } from "@/types/domain";

const link = "inline-flex min-h-9 items-center gap-1.5 rounded border border-border-strong px-3 text-sm font-medium hover:bg-muted";

/**
 * What staff need to cut the plate's logo:
 * - ready-made: the SVG itself, downloaded from the icon drawn here;
 * - picture: the customer's original file, to redraw as SVG;
 * - described in words: the request text (already in the line summary).
 */
export function PlateLogoAsset({
  customization: c,
  orderNumber,
  fileUrl,
  downloadUrl,
}: {
  customization: PlateCustomization;
  orderNumber: string;
  /** Signed URLs of the uploaded picture (view, and download), made server-side. */
  fileUrl?: string | null;
  downloadUrl?: string | null;
}) {
  const svgBox = useRef<HTMLSpanElement>(null);
  const kind = c.logoKind ?? (c.logoPath ? "upload" : undefined);
  if (!kind || c.logoLayout === "none") return null;

  if (kind === "preset" && c.logoPreset) {
    const download = () => {
      const svg = svgBox.current?.querySelector("svg");
      if (!svg) return;
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", "240");
      clone.setAttribute("height", "240");
      clone.removeAttribute("class");
      clone.removeAttribute("aria-hidden");
      const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${clone.outerHTML}`], { type: "image/svg+xml" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${orderNumber}-${c.logoPreset}.svg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    return (
      <div className="mt-2 flex items-center gap-3">
        <span ref={svgBox} className="flex size-12 items-center justify-center rounded border bg-background p-2">
          <LogoPresetIcon id={c.logoPreset} stroke="#000000" className="size-full" />
        </span>
        <button type="button" className={link} onClick={download}>
          <Download className="size-4" aria-hidden />
          {presetLabel(c.logoPreset)} · SVG татах
        </button>
      </div>
    );
  }

  if (kind === "upload") {
    if (!fileUrl) return <p className="mt-2 text-sm text-danger">Логоны зураг олдсонгүй</p>;
    return (
      <div className="mt-2 flex items-center gap-3">
        <a href={fileUrl} target="_blank" rel="noreferrer" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fileUrl} alt="Хэрэглэгчийн логоны зураг" className="size-12 rounded border bg-background object-contain" />
        </a>
        <a href={downloadUrl ?? fileUrl} className={link}>
          <Download className="size-4" aria-hidden />
          Зураг татах · SVG болгох
        </a>
      </div>
    );
  }

  return null;
}
