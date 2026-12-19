"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuantityInput } from "@/components/ui/quantity";
import { findVariant, initialSelection, missingOptions, variantLabel, type Selection } from "@/features/catalog/variants";
import { VariantPicker } from "@/features/catalog/components/variant-picker";
import { useCart } from "@/features/cart/store";
import { UPLOAD_RULES, validateUpload } from "@/features/uploads/rules";
import { uploadFile } from "@/features/uploads/upload";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/domain";
import { PlatePreview } from "./plate-preview";

export function PlatePurchase({ product, children }: { product: Product; children?: React.ReactNode }) {
  const cfg = product.customization ?? { mainMax: 14, subMax: 32, logo: true };
  const add = useCart((s) => s.add);
  const ids = { main: useId(), sub: useId(), agree: useId(), logo: useId() };
  const fileRef = useRef<HTMLInputElement>(null);

  const [selection, setSelection] = useState<Selection>(() => ({
    ...initialSelection(product),
    ...Object.fromEntries(product.options.map((o) => [o.name, o.values[0]?.value])),
  }));
  const [mainText, setMainText] = useState("");
  const [subText, setSubText] = useState("");
  const [layout, setLayout] = useState<"left" | "top">("left");
  const [logo, setLogo] = useState<{ url: string; name: string; size: number; path?: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);

  useEffect(() => () => (logo ? URL.revokeObjectURL(logo.url) : undefined), [logo]);

  const variant = findVariant(product, selection);
  const missing = missingOptions(product, selection);
  const color = selection[product.options.find((o) => o.type === "color")?.name ?? ""];
  const mainTooLong = mainText.length > cfg.mainMax;
  const subTooLong = subText.length > cfg.subMax;
  const ready = !!variant && variant.available > 0 && mainText.trim().length > 0 && !mainTooLong && !subTooLong && agreed && !uploading;

  async function onLogo(file: File | undefined) {
    if (!file) return;
    const err = validateUpload("plate_logo", file);
    if (err) return toast.error(err);
    const url = URL.createObjectURL(file);
    setLogo({ url, name: file.name, size: file.size });
    setUploading(true);
    try {
      const up = await uploadFile("plate_logo", file);
      setLogo({ url, name: file.name, size: file.size, path: up.path });
    } catch (e) {
      toast.error((e as Error).message);
      setLogo(null);
    } finally {
      setUploading(false);
    }
  }

  function addToCart() {
    setTried(true);
    if (!ready || !variant) return;
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      variantId: variant.id,
      variantLabel: variantLabel(variant),
      sku: variant.sku,
      unitPrice: variant.price,
      imageUrl: product.images[0]?.url ?? null,
      quantity: qty,
      maxQuantity: variant.available,
      customization: {
        mainText: mainText.trim(),
        subText: subText.trim() || undefined,
        logoPath: logo?.path,
        logoLayout: logo ? layout : "none",
      },
    });
  }

  const counter = (n: number, max: number) => (
    <span className={cn("text-[13px] tabular-nums", n > max ? "font-semibold text-danger" : "text-muted-foreground")}>
      {n}/{max}
    </span>
  );

  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-12">
      <div className="flex flex-col gap-2 md:sticky md:top-24 md:self-start">
        <PlatePreview color={color} mainText={mainText} subText={subText} logoUrl={logo?.url} layout={layout} />
        <p className="text-[13px] text-muted-foreground">Шууд preview · бичих тусам шинэчлэгдэнэ. Бодит бүтээгдэхүүн бага зэрэг ялгаатай байж болно.</p>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted-foreground">{product.category?.name} · Захиалгаар бичнэ</span>
          <h1 className="text-[32px] font-bold leading-tight md:text-[40px]">{product.name}</h1>
          {product.ratingCount > 0 ? (
            <span className="text-sm text-muted-foreground">★ {product.ratingAvg.toFixed(1)} · {product.ratingCount} үнэлгээ</span>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[28px] font-bold">{formatMNT(variant?.price ?? product.minPrice)}</span>
          <span className="text-sm text-muted-foreground">
            Лого нэмэхэд үнэ өөрчлөгдөхгүй · +{Math.floor((variant?.price ?? product.minPrice) * qty * 0.01)} оноо
          </span>
        </div>

        <VariantPicker
          product={product}
          selection={selection}
          onChange={(name, value) => setSelection((s) => ({ ...s, [name]: value }))}
          highlightMissing={tried && missing.length > 0}
        />

        <section className="flex flex-col gap-5 rounded border p-5" aria-labelledby="customize-heading">
          <h2 id="customize-heading" className="text-xl font-semibold">Хавтангаа тохируулах</h2>

          {cfg.logo ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold" id={ids.logo}>Лого (заавал биш)</span>
              {logo ? (
                <div className="flex items-center gap-3 rounded bg-muted p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logo.url} alt="" className="size-12 rounded bg-background object-contain p-1" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-medium">{logo.name}</p>
                    <p className="text-muted-foreground">{uploading ? "Хуулж байна…" : `${Math.round(logo.size / 1024)} КБ`}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>Солих</Button>
                  <Button variant="ghost" size="icon" aria-label="Лого устгах" onClick={() => setLogo(null)}>
                    <X />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-describedby={ids.logo}
                  className="flex min-h-20 items-center justify-center gap-3 rounded border border-dashed border-border-strong px-4 text-sm hover:border-foreground"
                >
                  <ImagePlus className="size-5" aria-hidden />
                  <span className="text-left">
                    <span className="block font-semibold">Лого оруулах</span>
                    <span className="text-muted-foreground">{UPLOAD_RULES.plate_logo.label} · тунгалаг дэвсгэртэй бол илүү цэвэр</span>
                  </span>
                </button>
              )}
              <input ref={fileRef} type="file" accept=".png,.svg,image/png,image/svg+xml" className="sr-only" tabIndex={-1} onChange={(e) => onLogo(e.target.files?.[0])} />
              {logo ? (
                <div className="flex gap-2" role="radiogroup" aria-label="Логоны байрлал">
                  {(
                    [
                      ["left", "Зүүн талд"],
                      ["top", "Дээр"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={layout === k}
                      onClick={() => setLayout(k)}
                      className={cn(
                        "min-h-11 rounded border px-4 text-sm font-medium",
                        layout === k ? "border-foreground bg-foreground text-background" : "border-border-strong",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor={ids.main} className="text-sm font-semibold">Үндсэн текст</label>
              {counter(mainText.length, cfg.mainMax)}
            </div>
            <Input
              id={ids.main}
              value={mainText}
              onChange={(e) => setMainText(e.target.value)}
              placeholder="9911 2233"
              aria-invalid={mainTooLong || (tried && !mainText.trim())}
              autoComplete="off"
            />
            <p className="text-[13px] text-muted-foreground">Утасны дугаар эсвэл богино нэр. {cfg.mainMax} тэмдэгт хүртэл.</p>
            {mainTooLong ? <p className="text-sm text-danger">Үндсэн текст хэт урт байна</p> : null}
            {tried && !mainText.trim() ? <p className="text-sm text-danger">Үндсэн текстээ оруулна уу</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor={ids.sub} className="text-sm font-semibold">Туслах текст (заавал биш)</label>
              {counter(subText.length, cfg.subMax)}
            </div>
            <Input id={ids.sub} value={subText} onChange={(e) => setSubText(e.target.value)} placeholder="Машинаа хөдөлгөх бол залгана уу" aria-invalid={subTooLong} autoComplete="off" />
            {subTooLong ? <p className="text-sm text-danger">Туслах текст хэт урт байна</p> : null}
          </div>

          <label htmlFor={ids.agree} className="flex cursor-pointer gap-3 text-sm leading-relaxed">
            <input id={ids.agree} type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-foreground" />
            <span>Дугаар, бичвэрээ шалгасан. Хувийн тохиргоотой тул энэ барааг буцаах боломжгүйг ойлгосон.</span>
          </label>
        </section>

        <div className="flex flex-col gap-3">
          <div className="flex gap-3">
            <QuantityInput value={qty} onChange={setQty} max={variant?.available || 99} />
            <Button size="lg" className="flex-1" onClick={addToCart} aria-disabled={!ready}>
              Сагслах
            </Button>
          </div>
          {tried && !agreed ? <p className="text-sm text-danger">Сагслахын өмнө бичвэрээ шалгаад тэмдэглэнэ үү</p> : null}
        </div>

        {children}
      </div>
    </div>
  );
}
