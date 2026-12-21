"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { AiImagePanel } from "./ai/ai-image-panel";
import { addProductImage, deleteProductImage, updateProductImages } from "./actions";
import { ImageUploadZone, uploadProductImageFile } from "./image-upload-zone";

export type EditorImage = { id: string; url: string; alt: string | null; colorValue: string | null };

export function ImagesEditor({
  productId,
  productName,
  initialImages,
  colorValues,
}: {
  productId: string;
  productName: string;
  initialImages: EditorImage[];
  /** Values of the product's color option, for binding an image to a color. */
  colorValues: string[];
}) {
  const [images, setImages] = useState(initialImages);
  const [snapshot, setSnapshot] = useState(initialImages);
  if (snapshot !== initialImages) {
    // Server sent a fresh list (upload/delete): keep local order and edits, add new, drop removed.
    setSnapshot(initialImages);
    setImages((cur) => {
      const ids = new Set(initialImages.map((x) => x.id));
      const kept = cur.filter((x) => ids.has(x.id));
      const known = new Set(kept.map((x) => x.id));
      return [...kept, ...initialImages.filter((x) => !known.has(x.id))];
    });
  }
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  const patch = (i: number, p: Partial<EditorImage>) => {
    setImages((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
    setDirty(true);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
    setDirty(true);
  };

  async function uploadOne(file: File): Promise<string | null> {
    const up = await uploadProductImageFile(productId, file);
    if ("error" in up) return up.error;
    const r = await addProductImage(productId, up.path, productName);
    return "error" in r ? r.error : null;
  }

  function persistOrder(next: EditorImage[], message: string) {
    start(async () => {
      const r = await updateProductImages({
        productId,
        images: next.map((x) => ({ id: x.id, alt: x.alt ?? "", colorValue: x.colorValue ?? "" })),
      });
      if ("error" in r) toast.error(r.error);
      else {
        setDirty(false);
        toast.success(message);
      }
    });
  }

  /** Moves an image to position 0 (cover) and saves the order right away. */
  function makeMain(i: number) {
    if (i === 0) return;
    const next = [images[i], ...images.filter((_, j) => j !== i)];
    setImages(next);
    persistOrder(next, "Нүүр зураг солигдлоо");
  }

  function saveMeta() {
    persistOrder(images, "Зургийн дараалал хадгалагдлаа");
  }

  function remove(img: EditorImage) {
    if (!confirm("Зургийг устгах уу?")) return;
    start(async () => {
      const r = await deleteProductImage(productId, img.id);
      if ("error" in r) toast.error(r.error);
      else setImages((xs) => xs.filter((x) => x.id !== img.id));
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded border p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Зураг ({images.length})</h2>
          <p className="text-sm text-muted-foreground">Эхний зураг нүүр зураг болно. ★ дарж нүүр зураг сонгоно.</p>
        </div>
      </div>

      <ImageUploadZone uploadOne={uploadOne} />

      {images.length === 0 ? (
        <p className="rounded bg-muted p-6 text-center text-sm text-muted-foreground">Зураг алга</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img, i) => (
            <li key={img.id} className="flex flex-col gap-2 rounded border p-2">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt ?? ""} className="aspect-square w-full rounded bg-muted object-cover" />
                {i === 0 ? <span className="absolute left-2 top-2 rounded bg-foreground px-2 py-0.5 text-xs font-semibold text-background">Нүүр</span> : null}
              </div>
              <Input aria-label="Alt текст" placeholder="Alt текст" className="h-9 text-sm" value={img.alt ?? ""} onChange={(e) => patch(i, { alt: e.target.value })} />
              {colorValues.length ? (
                <Select aria-label="Өнгө" className="h-9 text-sm" value={img.colorValue ?? ""} onChange={(e) => patch(i, { colorValue: e.target.value || null })}>
                  <option value="">Бүх өнгөнд</option>
                  {colorValues.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  {img.colorValue && !colorValues.includes(img.colorValue) ? <option value={img.colorValue}>{img.colorValue}</option> : null}
                </Select>
              ) : null}
              <div className="flex justify-between">
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="ghost" aria-label="Нүүр зураг болгох" title="Нүүр зураг болгох" disabled={i === 0 || pending} onClick={() => makeMain(i)}>
                    <Star aria-hidden className={i === 0 ? "fill-current" : undefined} />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label="Өмнө" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label="Хойно" disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown aria-hidden />
                  </Button>
                </div>
                <Button type="button" size="sm" variant="ghost" aria-label="Устгах" disabled={pending} onClick={() => remove(img)}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {images.length ? (
        <div className="flex items-center gap-3">
          <Button type="button" size="sm" disabled={pending || !dirty} onClick={saveMeta}>Дараалал, тайлбар хадгалах</Button>
          {dirty ? <span className="text-sm text-warning">Хадгалаагүй өөрчлөлт байна</span> : null}
        </div>
      ) : null}

      <AiImagePanel productId={productId} productName={productName} images={images.map((x) => ({ id: x.id, url: x.url }))} />
    </section>
  );
}
