"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/features/admin/ui/confirm";
import { offline } from "@/features/admin/ui/offline";
import { addProductImage, deleteProductImage, updateProductImages } from "./actions";
import type { AiProductContext } from "./ai/presets";
import { uploadProductImageFile } from "./image-upload-zone";
import { ProductGallery, type GalleryImage } from "./product-gallery";

/** The pictures of a product that exists. Every change is saved at once, apart from the form around it. */
export function ImagesEditor({
  productId,
  initialImages,
  colorValues,
  context,
  aiEnabled,
}: {
  productId: string;
  initialImages: GalleryImage[];
  colorValues: string[];
  context: AiProductContext;
  aiEnabled: boolean;
}) {
  const [confirm, confirmDialog] = useConfirm();
  const [pending, start] = useTransition();
  const [images, setImages] = useState(initialImages);
  const [snapshot, setSnapshot] = useState(initialImages);
  if (snapshot !== initialImages) {
    // A fresh list from the server (an upload, a deletion): keep the order on screen, add the new, drop the gone.
    setSnapshot(initialImages);
    const kept = images.filter((x) => initialImages.some((y) => y.id === x.id));
    setImages([...kept, ...initialImages.filter((x) => !kept.some((y) => y.id === x.id))]);
  }

  return (
    <>
      {confirmDialog}
      <ProductGallery
        productId={productId}
        images={images}
        colorValues={colorValues}
        context={context}
        aiEnabled={aiEnabled}
        busy={pending}
        uploadOne={async (file) => {
          const up = await uploadProductImageFile(productId, file);
          if ("error" in up) return up.error;
          const r = await addProductImage(productId, up.path, context.name).catch(offline);
          return "error" in r ? r.error : null;
        }}
        onChange={(next, what) => {
          const before = images;
          setImages(next);
          start(async () => {
            const r = await updateProductImages({ productId, images: next.map((x) => ({ id: x.id, alt: x.alt, colorValue: x.colorValue ?? "" })) }).catch(offline);
            if ("error" in r) {
              setImages(before);
              toast.error(r.error);
            } else toast.success(what === "order" ? "Зургийн дараалал хадгалагдлаа." : "Зургийн мэдээлэл хадгалагдлаа.");
          });
        }}
        onRemove={async (image) => {
          const ok = await confirm({ title: "Зургийг устгах уу?", description: "Дэлгүүрээс шууд алга болно. Буцаах боломжгүй.", confirmLabel: "Устгах", destructive: true });
          if (!ok) return;
          start(async () => {
            const r = await deleteProductImage(productId, image.id).catch(offline);
            if ("error" in r) toast.error(r.error);
            else setImages((all) => all.filter((x) => x.id !== image.id));
          });
        }}
      />
    </>
  );
}
