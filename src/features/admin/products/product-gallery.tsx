"use client";

import { GripVertical, ImageIcon, Sparkles, Star, Trash2, UploadCloud } from "lucide-react";
import { useState } from "react";
import { Button } from "@/features/admin/ui/button";
import { FormCard } from "@/features/admin/ui/card";
import { Dialog, DialogContent } from "@/features/admin/ui/dialog";
import { Field, Input } from "@/features/admin/ui/input";
import { Select } from "@/features/admin/ui/select";
import { useDragSort } from "@/features/admin/ui/use-drag-sort";
import { cn } from "@/lib/utils";
import { AiImagePanel } from "./ai/ai-image-panel";
import type { AiProductContext } from "./ai/presets";
import { ImageUploadZone } from "./image-upload-zone";

/** `id`: the row's id, or the path of an upload whose product does not exist yet. */
export type GalleryImage = { id: string; url: string; alt: string; colorValue: string | null };

export type GalleryProps = {
  productId: string;
  images: GalleryImage[];
  /** The values of the colour option: a picture can belong to one of them. */
  colorValues: string[];
  context: AiProductContext;
  aiEnabled: boolean;
  /** The product does not exist yet: chosen AI pictures are handed to `onAiSaved` instead of being attached. */
  draft?: boolean;
  busy: boolean;
  uploadOne: (file: File) => Promise<string | null>;
  onChange: (images: GalleryImage[], what: "order" | "details") => void;
  onRemove: (image: GalleryImage) => void;
  onAiSaved?: (images: { path: string; url: string }[]) => void;
};

/** The product's pictures: their order (the first is the cover), what each shows, and adding more. */
export function ProductGallery({ productId, images, colorValues, context, aiEnabled, draft, busy, uploadOne, onChange, onRemove, onAiSaved }: GalleryProps) {
  const [mode, setMode] = useState<"upload" | "ai">("upload");
  const [open, setOpen] = useState<GalleryImage | null>(null);
  const sort = useDragSort(images, (x) => x.id, (next) => onChange(next, "order"));

  return (
    <FormCard title="Зураг" className="space-y-5">
      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h3 className="text-sm font-medium">Галерей</h3>
          <p className="text-xs text-muted-foreground">
            {images.length} зураг{images.length > 1 ? " · чирж эрэмбэлнэ, эхнийх нь нүүр зураг" : ""}
          </p>
        </div>
        {images.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-secondary/40 px-4 py-10 text-center text-muted-foreground">
            <ImageIcon className="size-6" aria-hidden />
            <p className="text-sm">Зураг алга</p>
            <p className="text-xs">Доорх «Зураг нэмэх» хэсгээс оруулна.</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sort.items.map((img, i) => (
              <li key={img.id} data-sort-key={img.id} className={cn("group/tile relative aspect-square overflow-hidden rounded-lg bg-secondary", sort.dragging === img.id && "opacity-50")}>
                <button type="button" onClick={() => setOpen(img)} aria-label={`${i + 1}-р зургийн мэдээлэл`} className="absolute inset-0 -outline-offset-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.alt} draggable={false} className="size-full object-cover" />
                </button>
                {img.colorValue ? (
                  <span className="on-image pointer-events-none absolute left-1/2 top-2 max-w-1/2 -translate-x-1/2 truncate rounded px-1.5 py-0.5 text-[10px] font-medium">{img.colorValue}</span>
                ) : null}
                {images.length > 1 ? (
                  <button
                    type="button"
                    {...sort.handleProps(img)}
                    disabled={busy}
                    aria-label={`${i + 1}-р зураг: чирж, эсвэл сумаар байрыг нь солих`}
                    className={cn(TILE_BUTTON, "left-1.5 cursor-grab touch-none active:cursor-grabbing")}
                  >
                    <GripVertical className="size-4" aria-hidden />
                  </button>
                ) : null}
                <button type="button" disabled={busy} onClick={() => onRemove(img)} aria-label={`${i + 1}-р зургийг устгах`} className={cn(TILE_BUTTON, "right-1.5 hover:text-danger")}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
                {i === 0 ? (
                  <span className={STRIP}>
                    <Star className="size-3.5 fill-current" aria-hidden /> Нүүр зураг
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onChange([img, ...images.filter((x) => x.id !== img.id)], "order")}
                    className={cn(STRIP, "text-muted-foreground hover:text-foreground md:opacity-0 md:focus-visible:opacity-100 md:group-hover/tile:opacity-100")}
                  >
                    <Star className="size-3.5" aria-hidden /> Нүүр болгох
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <p role="status" className="sr-only">
          {sort.said}
        </p>
      </section>

      <section className="space-y-4 rounded-xl bg-secondary/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-medium">Зураг нэмэх</h3>
          {aiEnabled ? (
            <div role="tablist" aria-label="Зураг нэмэх арга" className="flex gap-1 rounded-lg bg-page p-1 text-sm">
              {(
                [
                  ["upload", "Бэлэн зураг", UploadCloud],
                  ["ai", "AI-аар үүсгэх", Sparkles],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  onClick={() => setMode(value)}
                  className={cn("flex min-h-9 items-center gap-1.5 rounded-md px-3 font-medium transition-colors", mode === value ? "bg-secondary" : "text-muted-foreground hover:text-foreground")}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              AI-аар үүсгэх идэвхгүй: серверт <code className="font-mono">OPENAI_API_KEY</code> тохируулаагүй байна.
            </p>
          )}
        </div>
        {/* Both stay mounted: leaving the tab must not lose an upload or a picture that is being made. */}
        <div hidden={aiEnabled && mode === "ai"}>
          <ImageUploadZone uploadOne={uploadOne} />
        </div>
        {aiEnabled ? (
          <div hidden={mode !== "ai"}>
            <AiImagePanel productId={productId} context={context} images={images} draft={draft} onSaved={onAiSaved} />
          </div>
        ) : null}
      </section>

      <Dialog open={!!open} onOpenChange={(next) => !next && setOpen(null)}>
        {open ? (
          <ImageDialog
            key={open.id}
            image={open}
            colorValues={colorValues}
            busy={busy}
            onDone={(patch) => {
              if (patch) onChange(images.map((x) => (x.id === open.id ? { ...x, ...patch } : x)), "details");
              setOpen(null);
            }}
          />
        ) : null}
      </Dialog>
    </FormCard>
  );
}

const TILE_BUTTON =
  "on-image absolute top-1.5 flex size-9 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:text-foreground focus-visible:opacity-100 disabled:pointer-events-none md:size-7 md:opacity-0 md:group-hover/tile:opacity-100";
const STRIP = "on-image absolute inset-x-0 bottom-0 flex min-h-9 items-center justify-center gap-1.5 text-[11px] font-medium transition-opacity md:min-h-7";

function ImageDialog({
  image,
  colorValues,
  busy,
  onDone,
}: {
  image: GalleryImage;
  colorValues: string[];
  busy: boolean;
  onDone: (patch?: Pick<GalleryImage, "alt" | "colorValue">) => void;
}) {
  const [alt, setAlt] = useState(image.alt);
  const [color, setColor] = useState(image.colorValue ?? "");
  const colors = [...new Set([...colorValues, ...(image.colorValue ? [image.colorValue] : [])])];
  return (
    <DialogContent
      title="Зургийн мэдээлэл"
      className="sm:max-w-lg"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={() => onDone()}>
            Болих
          </Button>
          <Button type="button" disabled={busy} onClick={() => onDone({ alt: alt.trim(), colorValue: color || null })}>
            Хадгалах
          </Button>
        </>
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.url} alt={image.alt} className="mx-auto max-h-[45dvh] w-auto max-w-full rounded-lg bg-secondary object-contain" />
      <Field label="Тайлбар (alt)" htmlFor="image-alt" hint="Зургийг хардаггүй хүн, хайлтын системд зориулсан тайлбар.">
        <Input id="image-alt" value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} />
      </Field>
      {colors.length ? (
        <Field label="Өнгө" htmlFor="image-color" hint="Энэ өнгийг сонгоход зураг нь гарч ирнэ.">
          <Select id="image-color" value={color} onValueChange={setColor} options={[{ value: "", label: "Бүх өнгөнд" }, ...colors.map((c) => ({ value: c, label: c }))]} />
        </Field>
      ) : null}
    </DialogContent>
  );
}
