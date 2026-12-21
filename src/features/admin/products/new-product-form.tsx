"use client";

import { useCallback, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { AiImagePanel } from "./ai/ai-image-panel";
import { createProductFull, discardDraftImage } from "./actions";
import { ImageUploadZone, uploadProductImageFile } from "./image-upload-zone";
import { EMPTY_PRODUCT, ProductForm, type ProductFormValues } from "./product-form";
import type { ProductInput } from "./schema";
import { TagsPicker } from "./tags-picker";
import { VariantsEditor, type EditorOption, type EditorVariant } from "./variants-editor";

type DraftImage = { path: string; url: string; alt: string; colorValue: string | null };

/** A simple product sells as one variant; it starts with that row so price and stock are right there. */
const FIRST_VARIANT: EditorVariant = {
  sku: "",
  options: {},
  price: 0,
  compareAtPrice: null,
  stock: 0,
  reserved: 0,
  imageUrl: null,
  isActive: true,
};

/**
 * New product in one form: images (with AI), product fields, options/variants and tags are all
 * filled in first and saved together. Uploads go to products/<draftId>/ and the product is
 * created with that id.
 */
export function NewProductForm({
  draftId,
  categories,
  tags,
}: {
  draftId: string;
  categories: { id: string; name: string }[];
  tags: { id: string; name: string }[];
}) {
  const [values, setValues] = useState<ProductFormValues>(EMPTY_PRODUCT);
  const [images, setImages] = useState<DraftImage[]>([]);
  const [options, setOptions] = useState<EditorOption[]>([]);
  const [variants, setVariants] = useState<EditorVariant[]>([FIRST_VARIANT]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [removing, startRemove] = useTransition();

  const onVariantsChange = useCallback((o: EditorOption[], v: EditorVariant[]) => {
    setOptions(o);
    setVariants(v);
  }, []);

  const categoryName = categories.find((c) => c.id === values.categoryId)?.name ?? null;
  const colorValues = options.filter((o) => o.type === "color").flatMap((o) => o.values.map((x) => x.value).filter(Boolean));

  async function uploadOne(file: File): Promise<string | null> {
    const up = await uploadProductImageFile(draftId, file);
    if ("error" in up) return up.error;
    const url = publicUrlFor(up.path);
    setImages((xs) => [...xs, { path: up.path, url, alt: "", colorValue: null }]);
    return null;
  }

  const patch = (i: number, p: Partial<DraftImage>) => setImages((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, d: -1 | 1) =>
    setImages((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const next = [...xs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const makeMain = (i: number) => setImages((xs) => [xs[i], ...xs.filter((_, j) => j !== i)]);
  function remove(img: DraftImage) {
    startRemove(async () => {
      const r = await discardDraftImage(draftId, img.path);
      if ("error" in r) toast.error(r.error);
      setImages((xs) => xs.filter((x) => x.path !== img.path));
      setVariants((vs) => vs.map((v) => (v.imageUrl === img.url ? { ...v, imageUrl: null } : v)));
    });
  }

  async function create(product: ProductInput) {
    if (product.isActive && images.length === 0) {
      return { error: "Идэвхтэй бараанд дор хаяж нэг зураг хэрэгтэй (эсвэл «Идэвхтэй»-г авч нуусан төлөвөөр хадгална уу)" };
    }
    // Empty SKUs (the starter row, or rows added before the slug was typed) are filled from the slug.
    const base = product.slug.toUpperCase().slice(0, 24);
    const used = new Set(variants.map((v) => v.sku).filter(Boolean));
    const withSku = variants.map((v, i) => {
      if (v.sku.trim()) return v;
      let sku = variants.length === 1 ? base : `${base}-${i + 1}`;
      while (used.has(sku)) sku = `${sku}-X`;
      used.add(sku);
      return { ...v, sku };
    });
    return createProductFull({
      draftId,
      product,
      options: options.map((o) => ({
        name: o.name,
        type: o.type,
        helpText: o.helpText,
        values: o.values.filter((x) => x.value.trim()).map((x) => ({ value: x.value, swatch: x.swatch })),
      })),
      variants: withSku.map((v) => ({
        sku: v.sku,
        options: v.options,
        price: v.price,
        compareAtPrice: v.compareAtPrice,
        stock: v.stock,
        imageUrl: v.imageUrl,
        isActive: v.isActive,
      })),
      images: images.map((img) => ({ path: img.path, alt: img.alt.trim() || product.name, colorValue: img.colorValue })),
      tagIds,
    });
  }

  const imagesSection = (
    <section className="flex flex-col gap-4 rounded border p-5">
      <div>
        <h2 className="text-lg font-semibold">Зураг ({images.length})</h2>
        <p className="text-sm text-muted-foreground">Эхний зураг нүүр зураг болно. ★ дарж нүүр зураг сонгоно.</p>
      </div>

      <ImageUploadZone uploadOne={uploadOne} />

      {images.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {images.map((img, i) => (
            <li key={img.path} className="flex flex-col gap-2 rounded border p-2">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt} className="aspect-square w-full rounded bg-muted object-cover" />
                {i === 0 ? <span className="absolute left-2 top-2 rounded bg-foreground px-2 py-0.5 text-xs font-semibold text-background">Нүүр</span> : null}
              </div>
              <Input aria-label="Alt текст" placeholder="Alt текст (хоосон бол нэр)" className="h-9 text-sm" value={img.alt} onChange={(e) => patch(i, { alt: e.target.value })} />
              {colorValues.length ? (
                <Select aria-label="Өнгө" className="h-9 text-sm" value={img.colorValue ?? ""} onChange={(e) => patch(i, { colorValue: e.target.value || null })}>
                  <option value="">Бүх өнгөнд</option>
                  {colorValues.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              ) : null}
              <div className="flex justify-between">
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="ghost" aria-label="Нүүр зураг болгох" title="Нүүр зураг болгох" disabled={i === 0} onClick={() => makeMain(i)}>
                    <Star aria-hidden className={i === 0 ? "fill-current" : undefined} />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label="Өмнө" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label="Хойно" disabled={i === images.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown aria-hidden />
                  </Button>
                </div>
                <Button type="button" size="sm" variant="ghost" aria-label="Устгах" disabled={removing} onClick={() => remove(img)}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <AiImagePanel
        productId={draftId}
        productName={values.name}
        images={images.map((x) => ({ id: x.path, url: x.url }))}
        draft={{
          context: { name: values.name, category: categoryName, shortDescription: values.shortDescription || null },
          onSaved: (saved) => setImages((xs) => [...xs, ...saved.map((s) => ({ ...s, alt: "", colorValue: null }))]),
        }}
      />
    </section>
  );

  return (
    <ProductForm
      initial={EMPTY_PRODUCT}
      categories={categories}
      onValuesChange={setValues}
      create={create}
      top={imagesSection}
      bottom={
        <>
          <VariantsEditor
            productId={draftId}
            productSlug={values.slug}
            initialOptions={[]}
            initialVariants={[FIRST_VARIANT]}
            images={images.map((x) => ({ url: x.url, alt: x.alt || null }))}
            onChange={onVariantsChange}
          />
          <TagsPicker allTags={tags} initialSelected={[]} onChange={setTagIds} />
        </>
      }
    />
  );
}

/** Same helper the server uses, so variant image URLs match the product_images rows written on create. */
function publicUrlFor(path: string) {
  return createClient().storage.from("product-images").getPublicUrl(path).data.publicUrl;
}
