"use client";

import { Check, ImagePlus, Phone, Type, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuantityInput } from "@/components/ui/quantity";
import { VariantPicker } from "@/features/catalog/components/variant-picker";
import { findVariant, initialSelection, missingOptions, variantLabel, type Selection } from "@/features/catalog/variants";
import { useCart } from "@/features/cart/store";
import { SaleCountdown } from "@/features/sale-events/countdown";
import { discountPercent, effectivePrice, variantSale } from "@/features/sale-events/types";
import { UPLOAD_RULES, validateUpload } from "@/features/uploads/rules";
import { uploadFile } from "@/features/uploads/upload";
import { formatMNT } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/domain";
import { MAIN_PLACEHOLDER, PlatePreview, plateAspect } from "./plate-preview";

type Mode = "phone" | "text";

const PHONE_DIGITS = 8;

/** «99112233» → «9911 2233», as the customer types. */
function formatPhone(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, PHONE_DIGITS);
  return d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
}

const SUB_SUGGESTIONS = ["Машинаа хөдөлгөх бол залгана уу", "Түр зогсож байна", "Залгаарай"];

/**
 * Number-plate customizer.
 *
 * The preview is the product here, so it never leaves the screen: on a phone it
 * sticks under the header while the fields scroll beneath it, on a desktop it
 * holds the left column. The form is four numbered steps that tick off as they
 * are completed, and a failed «Сагслах» scrolls to the first thing missing
 * instead of only painting it red somewhere off-screen.
 */
export function PlatePurchase({ product, children }: { product: Product; children?: React.ReactNode }) {
  const cfg = product.customization ?? { mainMax: 14, subMax: 32, logo: true };
  const phoneModeAllowed = cfg.mainMax >= PHONE_DIGITS + 1;
  const router = useRouter();
  const add = useCart((s) => s.add);
  const startBuyNow = useCart((s) => s.startBuyNow);
  const ids = { main: useId(), sub: useId(), agree: useId(), logo: useId(), mainHelp: useId(), mainErr: useId() };
  const fileRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLInputElement>(null);
  const agreeRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  useKeyboardPin(previewRef);

  const [selection, setSelection] = useState<Selection>(() => ({
    ...initialSelection(product),
    ...Object.fromEntries(product.options.map((o) => [o.name, o.values[0]?.value])),
  }));
  const [mode, setMode] = useState<Mode>(phoneModeAllowed ? "phone" : "text");
  const [mainText, setMainText] = useState("");
  const [subText, setSubText] = useState("");
  const [layout, setLayout] = useState<"left" | "top">("top");
  const [logo, setLogo] = useState<{ url: string; name: string; size: number; path?: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);

  useEffect(() => () => (logo ? URL.revokeObjectURL(logo.url) : undefined), [logo]);

  const variant = findVariant(product, selection);
  const missing = missingOptions(product, selection);
  const colorOpt = product.options.find((o) => o.type === "color");
  const sizeOpt = product.options.find((o) => o.type === "size") ?? product.options.find((o) => /хэмжээ/i.test(o.name));
  const swatch = colorOpt?.values.find((v) => v.value === selection[colorOpt.name])?.swatch ?? null;
  const aspect = plateAspect(sizeOpt ? selection[sizeOpt.name] : undefined);

  const sale = variant ? variantSale(variant) : null;
  const unitPrice = variant ? effectivePrice(variant) : product.minPrice;
  const soldOut = !!variant && variant.available <= 0;

  // The plate is cut without the space the input shows for readability.
  const main = mode === "phone" ? mainText.replace(/\s/g, "") : mainText.trim();
  const phoneDigits = main.replace(/\D/g, "").length;
  const mainError = !main
    ? "Хавтан дээр бичих дугаараа оруулна уу"
    : mode === "phone" && phoneDigits !== PHONE_DIGITS
      ? `Утасны дугаар ${PHONE_DIGITS} оронтой байна (одоо ${phoneDigits})`
      : main.length > cfg.mainMax
        ? `${cfg.mainMax} тэмдэгтээс хэтрэхгүй`
        : null;
  const subError = subText.trim().length > cfg.subMax ? `${cfg.subMax} тэмдэгтээс хэтрэхгүй` : null;

  const optionsDone = !!variant && missing.length === 0;
  const textDone = !mainError && !subError;
  const ready = optionsDone && !soldOut && textDone && agreed && !uploading;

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

  function switchMode(next: Mode) {
    setMode(next);
    if (next === "phone") setMainText((t) => formatPhone(t));
    requestAnimationFrame(() => mainRef.current?.focus());
  }

  /** Bring the first problem into view (and focus it) rather than leaving a red label off-screen. */
  function revealFirstProblem() {
    const target = !optionsDone ? optionsRef.current : mainError || subError ? mainRef.current : !agreed ? agreeRef.current : null;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target instanceof HTMLInputElement) target.focus({ preventScroll: true });
  }

  function submit(goToCheckout: boolean) {
    setTried(true);
    if (uploading) return toast.message("Лого хуулагдаж дуусахыг түр хүлээнэ үү");
    if (!ready || !variant) {
      if (soldOut) return toast.error("Энэ сонголт дууссан байна. Өөр өнгө эсвэл хэмжээ сонгоно уу");
      return revealFirstProblem();
    }
    const line = {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      variantId: variant.id,
      variantLabel: variantLabel(variant),
      sku: variant.sku,
      unitPrice,
      originalUnitPrice: sale ? variant.price : undefined,
      imageUrl: product.images[0]?.url ?? null,
      quantity: qty,
      maxQuantity: variant.available,
      customization: {
        mainText: main,
        subText: subText.trim() || undefined,
        logoPath: logo?.path,
        logoLayout: logo ? layout : ("none" as const),
      },
    };
    if (goToCheckout) {
      // Buy now goes around the cart: only this plate is ordered.
      startBuyNow(line);
      router.push("/checkout");
    } else add(line);
  }

  const counter = (n: number, max: number) => (
    <span className={cn("text-[13px] tabular-nums", n > max ? "font-semibold text-danger" : "text-muted-foreground")}>
      {n}/{max}
    </span>
  );

  const cta = (
    <>
      <Button size="lg" className="flex-1" onClick={() => submit(false)} aria-disabled={!ready}>
        {soldOut ? "Дууссан" : "Сагслах"}
      </Button>
      <Button size="lg" variant="outline" className="flex-1" onClick={() => submit(true)} aria-disabled={!ready}>
        Шууд захиалах
      </Button>
    </>
  );

  const summary = [
    ...product.options.map((o) => ({ label: o.name, value: selection[o.name] ?? "—" })),
    { label: "Дугаар", value: main || "—" },
    ...(subText.trim() ? [{ label: "Дээд мөр", value: subText.trim() }] : []),
    ...(logo ? [{ label: "Лого", value: layout === "left" ? "Дугаарын зүүн талд" : "Дээд мөрөнд" }] : []),
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-12 md:gap-y-6">
      {/* Title and price: above the preview on a phone, top of the right column on a desktop. */}
      <div className="flex flex-col gap-2 md:col-start-2">
        <span className="text-sm text-muted-foreground">{product.category?.name} · Захиалгаар хийнэ</span>
        <h1 className="text-[30px] font-bold leading-tight md:text-[40px]">{product.name}</h1>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
          <span className={cn("text-[26px] font-bold md:text-[28px]", sale && "text-danger")}>{formatMNT(unitPrice)}</span>
          {sale && variant ? (
            <>
              <s className="text-lg text-muted-foreground">{formatMNT(variant.price)}</s>
              <span className="rounded bg-danger px-2 py-0.5 text-sm font-semibold text-white">−{discountPercent(variant.price, sale.salePrice)}%</span>
            </>
          ) : null}
        </div>
        {sale ? (
          <span className="text-sm font-medium text-danger">
            {sale.eventName} · <SaleCountdown endsAt={sale.endsAt} />
          </span>
        ) : null}
        <span className="text-sm text-muted-foreground">
          Лого нэмэхэд үнэ өөрчлөгдөхгүй · +{Math.floor(unitPrice * qty * 0.01)} оноо
          {product.ratingCount > 0 ? ` · ★ ${product.ratingAvg.toFixed(1)} (${product.ratingCount})` : ""}
        </span>
      </div>

      {/* Live preview: only the plate card sticks, under the header (or the top edge once the header is away). */}
      <div
        ref={previewRef}
        className="sticky top-[var(--header-offset)] z-20 self-start transition-[top] duration-300 ease-out md:top-[calc(var(--header-offset)+1.5rem)] md:col-start-1 md:row-span-2 md:row-start-1"
      >
        <PlatePreview
          swatch={swatch}
          aspect={aspect}
          mainText={main}
          subText={subText}
          logoUrl={logo?.url}
          layout={layout}
          className="bg-transparent md:aspect-square md:bg-muted md:p-8"
        />
        <p className="mt-2 hidden text-[13px] text-muted-foreground md:block">Бодит бүтээгдэхүүн өнгө, фонтын хувьд бага зэрэг ялгаатай байж болно.</p>
      </div>

      <div className="flex flex-col gap-4 md:col-start-2">
        {/* 1 · Options */}
        <Step n={1} title="Өнгө, хэмжээ" done={optionsDone} ref={optionsRef}>
          <VariantPicker
            product={product}
            selection={selection}
            onChange={(name, value) => setSelection((s) => ({ ...s, [name]: value }))}
            highlightMissing={tried && missing.length > 0}
          />
          {soldOut ? <p className="text-sm font-medium text-danger">Энэ сонголт одоогоор дууссан байна</p> : null}
        </Step>

        {/* 2 · Text */}
        <Step n={2} title="Хавтан дээрх бичвэр" done={textDone}>
          {phoneModeAllowed ? (
            <div role="radiogroup" aria-label="Юу бичих вэ" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              {(
                [
                  ["phone", "Утасны дугаар", Phone],
                  ["text", "Чөлөөт бичвэр", Type],
                ] as const
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={mode === k}
                  onClick={() => switchMode(k)}
                  className={cn(
                    "flex min-h-10 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors",
                    mode === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor={ids.main} className="text-sm font-semibold">
                {mode === "phone" ? "Утасны дугаар" : "Үндсэн бичвэр"}
              </label>
              {mode === "phone" ? counter(phoneDigits, PHONE_DIGITS) : counter(main.length, cfg.mainMax)}
            </div>
            <Input
              ref={mainRef}
              id={ids.main}
              value={mainText}
              onChange={(e) => setMainText(mode === "phone" ? formatPhone(e.target.value) : e.target.value)}
              placeholder={mode === "phone" ? MAIN_PLACEHOLDER : "Жишээ: BAT 1987"}
              inputMode={mode === "phone" ? "numeric" : "text"}
              autoComplete={mode === "phone" ? "tel-national" : "off"}
              enterKeyHint="next"
              onFocus={(e) => keepVisibleBelow(e.currentTarget, previewRef.current)}
              maxLength={mode === "phone" ? PHONE_DIGITS + 1 : cfg.mainMax + 10}
              className="h-12 font-display text-xl tracking-[0.06em] placeholder:font-sans placeholder:text-base placeholder:tracking-normal"
              aria-invalid={(tried && !!mainError) || main.length > cfg.mainMax || undefined}
              aria-describedby={tried && mainError ? ids.mainErr : ids.mainHelp}
            />
            {tried && mainError ? (
              <p id={ids.mainErr} role="alert" className="text-sm text-danger">
                {mainError}
              </p>
            ) : (
              <p id={ids.mainHelp} className="text-[13px] text-muted-foreground">
                {mode === "phone"
                  ? "Хавтан дээр зайгүй, том stencil үсгээр хайчлагдана."
                  : `Нэр, үг эсвэл улсын дугаар. ${cfg.mainMax} тэмдэгт хүртэл.`}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor={ids.sub} className="text-sm font-semibold">
                Дээд мөр <span className="font-normal text-muted-foreground">(заавал биш)</span>
              </label>
              {counter(subText.trim().length, cfg.subMax)}
            </div>
            <Input
              id={ids.sub}
              value={subText}
              onChange={(e) => setSubText(e.target.value)}
              placeholder="Жишээ: @instagram_нэр"
              aria-invalid={!!subError || undefined}
              autoComplete="off"
              enterKeyHint="done"
              onFocus={(e) => keepVisibleBelow(e.currentTarget, previewRef.current)}
            />
            {subError ? <p className="text-sm text-danger">{subError}</p> : null}
            <div className="flex flex-wrap gap-1.5" aria-label="Санал болгох бичвэр">
              {SUB_SUGGESTIONS.filter((s) => s.length <= cfg.subMax).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSubText((cur) => (cur === s ? "" : s))}
                  aria-pressed={subText === s}
                  className={cn(
                    "min-h-9 rounded-full border px-3 text-[13px] transition-colors",
                    subText === s ? "border-foreground bg-foreground text-background" : "border-border-strong hover:bg-muted",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </Step>

        {/* 3 · Logo */}
        {cfg.logo ? (
          <Step n={3} title="Лого" optional done={!!logo?.path}>
            {logo ? (
              <div className="flex items-center gap-3 rounded-lg bg-muted p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo.url} alt="" className="size-12 rounded bg-background object-contain p-1" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">{logo.name}</p>
                  <p className="text-muted-foreground">{uploading ? "Хуулж байна…" : `${Math.round(logo.size / 1024)} КБ · хуулагдсан`}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                  Солих
                </Button>
                <Button variant="ghost" size="icon" aria-label="Лого устгах" onClick={() => setLogo(null)}>
                  <X />
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-describedby={ids.logo}
                className="flex min-h-16 items-center gap-3 rounded-lg border border-dashed border-border-strong px-4 py-3 text-left text-sm hover:border-foreground"
              >
                <ImagePlus className="size-5 shrink-0" aria-hidden />
                <span>
                  <span className="block font-semibold">Лого оруулах</span>
                  <span id={ids.logo} className="text-muted-foreground">
                    {UPLOAD_RULES.plate_logo.label} · тунгалаг дэвсгэртэй бол илүү цэвэр
                  </span>
                </span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept=".png,.svg,image/png,image/svg+xml"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                void onLogo(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {logo ? (
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Логоны байрлал">
                {(
                  [
                    ["top", "Дээд мөрөнд"],
                    ["left", "Дугаарын зүүн талд"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={layout === k}
                    onClick={() => setLayout(k)}
                    className={cn(
                      "min-h-10 rounded-md text-sm font-medium transition-colors",
                      layout === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </Step>
        ) : null}

        {/* 4 · Review */}
        <Step n={cfg.logo ? 4 : 3} title="Шалгаад захиалах" done={ready}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-muted/60 p-3 text-sm">
            {summary.map((s) => (
              <div key={s.label} className="contents">
                <dt className="text-muted-foreground">{s.label}</dt>
                <dd className={cn("min-w-0 break-words font-medium", s.value === "—" && "text-muted-foreground")}>{s.value}</dd>
              </div>
            ))}
          </dl>

          <label
            htmlFor={ids.agree}
            className={cn(
              "flex cursor-pointer gap-3 rounded-lg border p-3 text-sm leading-relaxed transition-colors",
              tried && !agreed ? "border-danger bg-danger/5" : agreed ? "border-foreground" : "border-border",
            )}
          >
            <input
              ref={agreeRef}
              id={ids.agree}
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-foreground"
            />
            <span>Дугаар, бичвэрээ шалгасан. Хувийн тохиргоотой тул энэ барааг буцаах боломжгүйг ойлгосон.</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <QuantityInput value={qty} onChange={setQty} max={variant?.available || 99} />
            <span className="text-sm text-muted-foreground">
              Нийт <span className="font-semibold text-foreground tabular-nums">{formatMNT(unitPrice * qty)}</span>
            </span>
          </div>
          <div className="hidden gap-3 sm:flex">{cta}</div>
          {tried && !ready && !soldOut ? (
            <p role="alert" className="text-sm text-danger">
              {!optionsDone
                ? "Өнгө, хэмжээгээ сонгоно уу"
                : mainError || subError
                  ? "Бичвэрээ шалгана уу"
                  : !agreed
                    ? "Бичвэрээ шалгасан гэдгээ тэмдэглэнэ үү"
                    : null}
            </p>
          ) : null}
        </Step>

        {children}
      </div>

      {/* Phone: sticky buy bar, same as the standard product page. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">{cta}</div>
    </div>
  );
}

const KEYBOARD_MIN_PX = 120;

function keyboardOpen(vv: VisualViewport) {
  return window.innerHeight - vv.height > KEYBOARD_MIN_PX;
}

/**
 * With the on-screen keyboard up, iOS (and Android Chrome) shrink only the
 * visual viewport; `sticky` still sticks to the top of the layout viewport,
 * which the browser has panned up out of sight to show the focused field. So
 * the preview vanished exactly while typing. Shift it down by the visual
 * viewport's offset so it sits at the top of what is actually visible.
 */
function useKeyboardPin(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport;
    const el = ref.current;
    if (!vv || !el) return;
    const update = () => {
      const off = keyboardOpen(vv) && window.innerWidth < 768 ? Math.max(0, vv.offsetTop) : 0;
      el.style.transform = off ? `translateY(${off}px)` : "";
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      el.style.transform = "";
    };
  }, [ref]);
}

/**
 * Once the keyboard has opened, make sure the field sits between the pinned
 * preview and the keyboard; the browser's own scroll-into-view ignores the
 * preview and often leaves the field under it.
 */
function keepVisibleBelow(field: HTMLElement, preview: HTMLElement | null) {
  if (window.innerWidth >= 768 || !preview) return;
  window.setTimeout(() => {
    const vv = window.visualViewport;
    const top = (vv?.offsetTop ?? 0) + preview.getBoundingClientRect().height + 16;
    const bottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 16;
    const r = field.getBoundingClientRect();
    // Label and counter sit above the input: keep them in view too.
    const want = r.top - 32;
    if (want < top || r.bottom > bottom) window.scrollBy({ top: want - top, behavior: "smooth" });
  }, 350);
}

function Step({
  n,
  title,
  done,
  optional,
  children,
  ref,
}: {
  n: number;
  title: string;
  done: boolean;
  optional?: boolean;
  children: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}) {
  const headingId = useId();
  return (
    <section ref={ref} aria-labelledby={headingId} className="flex scroll-mt-48 flex-col gap-4 rounded-lg border p-4 sm:p-5">
      <h2 id={headingId} className="flex items-center gap-3 text-lg font-semibold">
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors",
            done ? "bg-success text-white" : "bg-foreground text-background",
          )}
          aria-hidden
        >
          {done ? <Check className="size-4" strokeWidth={3} /> : n}
        </span>
        {title}
        {optional ? <span className="text-sm font-normal text-muted-foreground">(заавал биш)</span> : null}
        {done ? <span className="sr-only">· бөглөгдсөн</span> : null}
      </h2>
      {children}
    </section>
  );
}
