"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { offline } from "@/features/admin/ui/offline";
import { createClient } from "@/lib/supabase/client";
import { createProductFull, discardDraftImage } from "./actions";
import { uploadProductImageFile } from "./image-upload-zone";
import { ProductForm, type ProductDraft, type SaveProduct } from "./product-form";
import { ProductGallery, type GalleryImage } from "./product-gallery";
import type { Tag } from "./tags-picker";
import { NEW_VARIANT } from "./variants";

/** A simple product sells as one variant; it starts with that row, so its price and stock are right there. */
const EMPTY: ProductDraft = {
  product: {
    name: "",
    slug: "",
    categoryId: null,
    kind: "standard",
    shortDescription: "",
    descriptionHtml: "",
    specs: [],
    customization: null,
    bundleNote: "",
    leadTimeDays: null,
    isReturnable: true,
    isActive: true,
    isFeatured: false,
  },
  options: [],
  variants: [NEW_VARIANT],
  tagIds: [],
};

/** Uploads go to products/<draftId>/ while the form is filled in, and the product is created with that id. */
export function NewProductForm({ draftId, categories, tags, aiEnabled }: { draftId: string; categories: { id: string; name: string }[]; tags: Tag[]; aiEnabled: boolean }) {
  // An image's id is its path in the storage until the product exists.
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [removing, startRemoving] = useTransition();

  const save: SaveProduct = async ({ product, options, variants, tagIds }) => {
    if (product.isActive && images.length === 0) return { error: "Зураг алга. Дор хаяж нэг зураг нэмэх, эсвэл төлвийг «Нуусан» болгож хадгална уу." };
    const r = await createProductFull({
      draftId,
      product,
      options: options.map((o) => ({ ...o, values: o.values.filter((x) => x.value.trim()) })),
      variants: variants.map((v) => ({ ...v, imageUrl: images.some((x) => x.url === v.imageUrl) ? v.imageUrl : null })),
      images: images.map((x) => ({ path: x.id, alt: x.alt.trim() || product.name, colorValue: x.colorValue })),
      tagIds,
    });
    if ("error" in r) return r;
    return { ok: true, message: product.isActive ? `«${product.name}» нэмэгдлээ. Сайтад шууд харагдана.` : `«${product.name}» нэмэгдлээ. Нуусан тул сайтад харагдахгүй байна.` };
  };

  return (
    <ProductForm
      initial={EMPTY}
      categories={categories}
      tags={tags}
      images={images}
      unsavedImages={images.length > 0}
      submitLabel="Бараа хадгалах"
      save={save}
      gallery={(context, colorValues) => (
        <ProductGallery
          productId={draftId}
          draft
          images={images}
          colorValues={colorValues}
          context={context}
          aiEnabled={aiEnabled}
          busy={removing}
          uploadOne={async (file) => {
            const up = await uploadProductImageFile(draftId, file);
            if ("error" in up) return up.error;
            const { publicUrl } = createClient().storage.from("product-images").getPublicUrl(up.path).data;
            setImages((all) => [...all, { id: up.path, url: publicUrl, alt: "", colorValue: null }]);
            return null;
          }}
          onChange={setImages}
          onRemove={(image) =>
            startRemoving(async () => {
              const r = await discardDraftImage(draftId, image.id).catch(offline);
              if ("error" in r) toast.error(r.error);
              setImages((all) => all.filter((x) => x.id !== image.id));
            })
          }
          onAiSaved={(saved) => setImages((all) => [...all, ...saved.map((s) => ({ id: s.path, url: s.url, alt: "", colorValue: null }))])}
        />
      )}
    />
  );
}
