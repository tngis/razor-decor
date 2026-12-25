"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/features/admin/ui/button";
import { useConfirm } from "@/features/admin/ui/confirm";
import { offline } from "@/features/admin/ui/offline";
import { deleteProduct, saveProductFull } from "./actions";
import { ImagesEditor } from "./images-editor";
import { ProductForm, type ProductDraft, type SaveProduct } from "./product-form";
import type { GalleryImage } from "./product-gallery";
import type { RowVariant } from "./stock";
import type { Tag } from "./tags-picker";

export function EditProductForm({
  productId,
  initial,
  live,
  images,
  categories,
  tags,
  orderCount,
  aiEnabled,
}: {
  productId: string;
  initial: ProductDraft;
  live: RowVariant[];
  images: GalleryImage[];
  categories: { id: string; name: string }[];
  tags: Tag[];
  /** Orders it is part of: with any it can only be hidden. */
  orderCount: number;
  aiEnabled: boolean;
}) {
  const save: SaveProduct = async ({ product, options, variants, tagIds }, opened, changed) => {
    const r = await saveProductFull({
      productId,
      opened: { product: opened.product, catalog: { options: opened.options, variants: opened.variants } },
      ...(changed.product ? { product } : {}),
      ...(changed.catalog
        ? {
            catalog: {
              options: options.map((o) => ({ ...o, values: o.values.filter((x) => x.value.trim()) })),
              variants: variants.map((v) => ({ ...v, expectedStock: v.stockFrom ?? live.find((l) => l.id === v.id)?.stock })),
            },
          }
        : {}),
      ...(changed.tags ? { tagIds } : {}),
    });
    if ("error" in r) return r;
    const kept = r.archived ? ` ${r.archived} хувилбар захиалгад орсон тул устгалгүй нуулаа.` : "";
    return { ok: true, message: `«${product.name}» хадгалагдлаа. ${product.isActive ? "Өөрчлөлт сайтад шууд харагдана." : "Бараа сайтад харагдахгүй байна."}${kept}` };
  };

  return (
    <ProductForm
      initial={initial}
      categories={categories}
      tags={tags}
      images={images}
      live={live}
      submitLabel="Хадгалах"
      save={save}
      gallery={(context, colorValues) => <ImagesEditor productId={productId} initialImages={images} colorValues={colorValues} context={context} aiEnabled={aiEnabled} />}
    >
      <DeleteProduct productId={productId} name={initial.product.name} orderCount={orderCount} />
    </ProductForm>
  );
}

function DeleteProduct({ productId, name, orderCount }: { productId: string; name: string; orderCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  if (orderCount) {
    return <p className="text-right text-xs text-muted-foreground">{orderCount} захиалгад орсон тул устгах боломжгүй. Зарахгүй бол төлвийг нь «Нуусан» болгоно уу.</p>;
  }
  return (
    <div className="flex justify-end">
      {confirmDialog}
      <Button
        type="button"
        variant="ghost"
        className="text-danger hover:bg-danger/10"
        loading={pending}
        onClick={async () => {
          const ok = await confirm({
            title: `«${name}» барааг устгах уу?`,
            description: "Бараа, түүний хувилбар, үлдэгдэл, зураг бүгд устна. Буцаах боломжгүй.",
            confirmLabel: "Устгах",
            destructive: true,
          });
          if (!ok) return;
          start(async () => {
            const r = await deleteProduct(productId).catch(offline);
            if ("error" in r) {
              toast.error(r.error);
              return;
            }
            toast.success(`«${name}» устгагдлаа.`);
            router.push("/admin/products");
          });
        }}
      >
        <Trash2 aria-hidden /> Барааг устгах
      </Button>
    </div>
  );
}
