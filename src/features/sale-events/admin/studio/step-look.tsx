"use client";

import { ImageField } from "@/features/admin/ui/image-field";
import { FieldError } from "@/features/admin/ui/input";
import { uploadImage } from "@/features/admin/upload-image";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatRemaining } from "../../countdown";
import { fromUbInput, type PickerProduct } from "../schema";
import { cardSale, type DraftItem, type Step } from "./model";
import type { Studio } from "./use-studio";

const EDITABLE = ["Баннер", "Нэр", "Тайлбар"];
const IN_PLACE = "w-full rounded-md bg-transparent px-2 -outline-offset-1 transition-colors placeholder:text-muted-foreground/70 hover:bg-secondary/60 focus-visible:bg-secondary/60";

/** 3. The event as the sale page shows it, written right where it stands. */
export function StepLook({ studio, onGo }: { studio: Studio; onGo: (step: Step) => void }) {
  const { draft, errors, byId, patch, now } = studio;
  const start = Date.parse(fromUbInput(draft.startsAt) ?? "");
  const end = Date.parse(fromUbInput(draft.endsAt) ?? "");
  const left = end - Math.max(start, now);
  const cards = draft.items.flatMap((item) => {
    const p = byId.get(item.productId);
    return p?.isActive ? [{ item, p }] : [];
  });

  return (
    <div className="space-y-3">
      <ol aria-label="Засах хэсгүүд" className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
        {EDITABLE.map((label, i) => (
          <li key={label} className="inline-flex items-center gap-1.5">
            <Marker n={i + 1} />
            {label}
          </li>
        ))}
      </ol>

      <div className="shop-look space-y-5 rounded-2xl bg-background p-4 text-foreground shadow-lift sm:p-6">
        <div className="relative">
          <Marker n={1} className="absolute -left-2 -top-2 z-10" />
          <ImageField
            label="Баннер зураг"
            value={draft.bannerUrl}
            onChange={(bannerUrl) => patch({ bannerUrl })}
            upload={(file) => uploadImage(file, "sales")}
            onBusyChange={studio.setUploading}
            hint="3:1 харьцаатай, 1800px орчим өргөнтэй. JPG / PNG / WebP · 8MB хүртэл"
            className="aspect-[3/1] rounded"
          />
          <FieldError>{errors.bannerUrl}</FieldError>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1 basis-72 space-y-1">
            <div className="flex items-center gap-1.5">
              <Marker n={2} />
              <input
                aria-label="Нэр"
                aria-invalid={!!errors.name || undefined}
                value={draft.name}
                maxLength={80}
                placeholder="Арга хэмжээний нэр"
                onChange={(e) => patch({ name: e.target.value })}
                className={cn(IN_PLACE, "h-12 text-2xl font-semibold sm:text-[28px]")}
              />
            </div>
            <FieldError>{errors.name}</FieldError>
            <div className="flex items-start gap-1.5">
              <Marker n={3} className="mt-2" />
              <textarea
                aria-label="Тайлбар"
                aria-invalid={!!errors.description || undefined}
                value={draft.description}
                maxLength={500}
                rows={2}
                placeholder="Тайлбар нэмэх (заавал биш)"
                onChange={(e) => patch({ description: e.target.value })}
                className={cn(IN_PLACE, "field-sizing-content min-h-16 max-w-2xl resize-none py-1.5 text-base text-muted-foreground")}
              />
            </div>
            <FieldError>{errors.description}</FieldError>
          </div>
          {left > 0 ? <span className="rounded bg-danger px-3 py-1.5 text-sm font-semibold tabular-nums text-white">Дуусахад {formatRemaining(left)} үлдлээ</span> : null}
        </div>

        {cards.length ? (
          <ul aria-label="Хямдарсан бараа" className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {cards.slice(0, 4).map(({ item, p }) => (
              <PreviewCard key={p.id} item={item} product={p} />
            ))}
          </ul>
        ) : (
          <div className="space-y-4">
            <div aria-hidden className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={cn("aspect-square rounded bg-secondary", i > 1 && "max-md:hidden")} />
              ))}
            </div>
            <p className="text-center text-sm text-muted-foreground">
              <button type="button" onClick={() => onGo("products")} className="font-medium text-foreground underline underline-offset-4">
                Бараагаа 2-р алхамд сонгоно уу
              </button>{" "}
              — сонгосон эхний 4 бараа энд харагдана.
            </p>
          </div>
        )}
        {cards.length > 4 ? <p className="text-center text-sm text-muted-foreground">…бас {cards.length - 4} бараа</p> : null}
      </div>
    </div>
  );
}

function PreviewCard({ item, product: p }: { item: DraftItem; product: PickerProduct }) {
  const sale = cardSale(item, p);
  const prices = p.variants.filter((v) => v.isActive).map((v) => v.price);
  const from = (prices: number, range: boolean) => `${formatMNT(prices)}${range ? "-с" : ""}`;
  return (
    <li className="space-y-2">
      <div className="relative">
        {p.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt="" loading="lazy" className="aspect-square w-full rounded object-cover" />
        ) : (
          <div className="aspect-square w-full rounded bg-secondary" />
        )}
        {sale?.maxPercent ? <span className="absolute left-2 top-2 rounded bg-danger px-2 py-0.5 text-xs font-semibold text-white">−{sale.maxPercent}%</span> : null}
      </div>
      <p className="text-[15px] font-medium leading-snug">{p.name}</p>
      <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-bold">
        {sale ? (
          <>
            <span className="text-danger">{from(sale.minPrice, sale.hasRange)}</span>
            {sale.minBasePrice > sale.minPrice ? <s className="text-[13px] font-normal text-muted-foreground">{formatMNT(sale.minBasePrice)}</s> : null}
          </>
        ) : prices.length ? (
          from(Math.min(...prices), new Set(prices).size > 1)
        ) : null}
      </p>
    </li>
  );
}

/** The number that ties a place in the preview to the list over it. */
function Marker({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-cta text-[11px] font-semibold text-cta-foreground", className)}>
      {n}
    </span>
  );
}
