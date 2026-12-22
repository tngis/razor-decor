"use client";

import {
  Check,
  ImagePlus,
  LayoutGrid,
  PenLine,
  Phone,
  Type,
  Upload,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuantityInput } from "@/components/ui/quantity";
import { VariantPicker } from "@/features/catalog/components/variant-picker";
import {
  findVariant,
  initialSelection,
  missingOptions,
  variantLabel,
  type Selection,
} from "@/features/catalog/variants";
import { useCart } from "@/features/cart/store";
import { SaleCountdown } from "@/features/sale-events/countdown";
import {
  discountPercent,
  effectivePrice,
  variantSale,
} from "@/features/sale-events/types";
import { UPLOAD_RULES, validateUpload } from "@/features/uploads/rules";
import { uploadFile } from "@/features/uploads/upload";
import { formatMNT } from "@/lib/format";
import { isTextField, keyboardOpen } from "@/lib/keyboard";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/domain";
import { LOGO_REQUEST_MAX, logoSummary } from "./logo-presets";
import { PHONE_DIGITS, useOwnNumber } from "./own-number";
import { PresetPicker } from "./preset-picker";
import {
  MAIN_PLACEHOLDER,
  type PlateLogo,
  PlatePreview,
  plateAspect,
} from "./plate-preview";

type LogoTab = "preset" | "upload" | "text";

type Mode = "phone" | "text";

/** «99112233» → «9911 2233», as the customer types. */
function formatPhone(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, PHONE_DIGITS);
  return d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
}

/**
 * Number-plate customizer.
 *
 * The preview is the product here, so it never leaves the screen: on a phone it
 * sticks under the header while the fields scroll beneath it, on a desktop it
 * holds the left column. The form is four numbered steps that tick off as they
 * are completed, and a failed «Сагслах» scrolls to the first thing missing
 * instead of only painting it red somewhere off-screen.
 */
export function PlatePurchase({
  product,
  children,
}: {
  product: Product;
  children?: React.ReactNode;
}) {
  const cfg = product.customization ?? { mainMax: 14, subMax: 32, logo: true };
  const phoneModeAllowed = cfg.mainMax >= PHONE_DIGITS + 1;
  const router = useRouter();
  const add = useCart((s) => s.add);
  const startBuyNow = useCart((s) => s.startBuyNow);
  const ids = {
    main: useId(),
    sub: useId(),
    agree: useId(),
    logo: useId(),
    logoReq: useId(),
    mainHelp: useId(),
    mainErr: useId(),
  };
  const fileRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLInputElement>(null);
  const agreeRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  useKeyboardPin(previewRef);

  const [selection, setSelection] = useState<Selection>(() => ({
    ...initialSelection(product),
    ...Object.fromEntries(
      product.options.map((o) => [o.name, o.values[0]?.value]),
    ),
  }));
  const [mode, setMode] = useState<Mode>(phoneModeAllowed ? "phone" : "text");
  // null until the customer edits it: a signed-in customer starts with their
  // own number, and one who clears it is not given it back.
  const [typed, setTyped] = useState<string | null>(null);
  const ownNumber = useOwnNumber();
  const mainText = typed ?? (mode === "phone" ? formatPhone(ownNumber) : "");
  /** Stands in, in grey, for the digits not typed yet. */
  const sampleNumber = ownNumber || MAIN_PLACEHOLDER;
  const [subText, setSubText] = useState("");
  const [layout, setLayout] = useState<"left" | "top">("top");
  // Three ways to give a logo; only the open tab's choice goes on the plate.
  const [logoTab, setLogoTab] = useState<LogoTab>("preset");
  const [preset, setPreset] = useState<string | null>(null);
  const [upload, setUpload] = useState<{
    url: string;
    name: string;
    size: number;
    path?: string;
  } | null>(null);
  const [logoRequest, setLogoRequest] = useState("");
  const [uploading, setUploading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);

  // Keyed on the URL, not the object: the same preview URL lives on after the upload finishes.
  const uploadUrl = upload?.url;
  useEffect(
    () => () => (uploadUrl ? URL.revokeObjectURL(uploadUrl) : undefined),
    [uploadUrl],
  );

  const request = logoRequest.trim();
  const plateLogo: PlateLogo | null = !cfg.logo
    ? null
    : logoTab === "preset" && preset
      ? { type: "preset", id: preset }
      : logoTab === "upload" && upload
        ? { type: "image", url: upload.url }
        : logoTab === "text" && request
          ? { type: "text" }
          : null;
  const logoFields =
    plateLogo?.type === "preset"
      ? { logoKind: "preset" as const, logoPreset: preset! }
      : plateLogo?.type === "image" && upload?.path
        ? { logoKind: "upload" as const, logoPath: upload.path }
        : plateLogo?.type === "text"
          ? { logoKind: "text" as const, logoRequest: request }
          : null;

  const variant = findVariant(product, selection);
  const missing = missingOptions(product, selection);
  const colorOpt = product.options.find((o) => o.type === "color");
  const sizeOpt =
    product.options.find((o) => o.type === "size") ??
    product.options.find((o) => /хэмжээ/i.test(o.name));
  const swatch =
    colorOpt?.values.find((v) => v.value === selection[colorOpt.name])
      ?.swatch ?? null;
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
  const subError =
    subText.trim().length > cfg.subMax
      ? `${cfg.subMax} тэмдэгтээс хэтрэхгүй`
      : null;

  const optionsDone = !!variant && missing.length === 0;
  const textDone = !mainError && !subError;
  const ready = optionsDone && !soldOut && textDone && agreed && !uploading;

  async function onLogo(file: File | undefined) {
    if (!file) return;
    const err = validateUpload("plate_logo", file);
    if (err) return toast.error(err);
    const url = URL.createObjectURL(file);
    setUpload({ url, name: file.name, size: file.size });
    setUploading(true);
    try {
      const up = await uploadFile("plate_logo", file);
      setUpload({ url, name: file.name, size: file.size, path: up.path });
    } catch (e) {
      toast.error((e as Error).message);
      setUpload(null);
    } finally {
      setUploading(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    if (next === "phone") setTyped((t) => (t && formatPhone(t)) || null);
    requestAnimationFrame(() => mainRef.current?.focus());
  }

  /** Bring the first problem into view (and focus it) rather than leaving a red label off-screen. */
  function revealFirstProblem() {
    const target = !optionsDone
      ? optionsRef.current
      : mainError || subError
        ? mainRef.current
        : !agreed
          ? agreeRef.current
          : null;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target instanceof HTMLInputElement)
      target.focus({ preventScroll: true });
  }

  function submit(goToCheckout: boolean) {
    setTried(true);
    if (uploading)
      return toast.message("Лого хуулагдаж дуусахыг түр хүлээнэ үү");
    if (!ready || !variant) {
      if (soldOut)
        return toast.error(
          "Энэ сонголт дууссан байна. Өөр өнгө эсвэл хэмжээ сонгоно уу",
        );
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
        ...logoFields,
        logoLayout: logoFields ? layout : ("none" as const),
      },
    };
    if (goToCheckout) {
      // Buy now goes around the cart: only this plate is ordered.
      startBuyNow(line);
      router.push("/checkout");
    } else add(line);
  }

  const counter = (n: number, max: number) => (
    <span
      className={cn(
        "text-[13px] tabular-nums",
        n > max ? "font-semibold text-danger" : "text-muted-foreground",
      )}
    >
      {n}/{max}
    </span>
  );

  const cta = (
    <>
      <Button
        size="lg"
        className="flex-1"
        onClick={() => submit(false)}
        aria-disabled={!ready}
      >
        {soldOut ? "Дууссан" : "Сагслах"}
      </Button>
      <Button
        size="lg"
        variant="outline"
        className="flex-1"
        onClick={() => submit(true)}
        aria-disabled={!ready}
      >
        Шууд захиалах
      </Button>
    </>
  );

  const summary = [
    ...product.options.map((o) => ({
      label: o.name,
      value: selection[o.name] ?? "—",
    })),
    { label: "Дугаар", value: main || "—" },
    ...(subText.trim() ? [{ label: "Дээд мөр", value: subText.trim() }] : []),
    ...(logoFields
      ? [
          {
            label: "Лого",
            value:
              logoSummary({
                mainText: main,
                ...logoFields,
                logoLayout: layout,
              }) ?? "",
          },
        ]
      : []),
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-12 md:gap-y-6">
      {/* Title and price: above the preview on a phone, top of the right column on a desktop. */}
      <div className="flex flex-col gap-2 md:col-start-2">
        <span className="text-sm text-muted-foreground">
          {product.category?.name} · Захиалгаар хийнэ
        </span>
        <h1 className="text-[30px] font-bold leading-tight md:text-[40px]">
          {product.name}
        </h1>
        <div
          className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
          aria-live="polite"
        >
          <span
            className={cn(
              "text-[26px] font-bold md:text-[28px]",
              sale && "text-danger",
            )}
          >
            {formatMNT(unitPrice)}
          </span>
          {sale && variant ? (
            <>
              <s className="text-lg text-muted-foreground">
                {formatMNT(variant.price)}
              </s>
              <span className="rounded bg-danger px-2 py-0.5 text-sm font-semibold text-white">
                −{discountPercent(variant.price, sale.salePrice)}%
              </span>
            </>
          ) : null}
        </div>
        {sale ? (
          <span className="text-sm font-medium text-danger">
            {sale.eventName} · <SaleCountdown endsAt={sale.endsAt} />
          </span>
        ) : null}
        {product.ratingCount > 0 ? (
          <span className="text-sm text-muted-foreground">
            ★ {product.ratingAvg.toFixed(1)} ({product.ratingCount})
          </span>
        ) : null}
      </div>

      {/* Live preview: only the plate card sticks, under the header (or the top edge once the header is away). */}
      <div
        ref={previewRef}
        className="sticky top-[calc(var(--header-offset)+0.75rem)] z-20 self-start transition-[top] duration-300 ease-out in-data-keyboard:transition-none md:top-[calc(var(--header-offset)+1.5rem)] md:col-start-1 md:row-span-2 md:row-start-1"
      >
        <PlatePreview
          swatch={swatch}
          aspect={aspect}
          mainText={main}
          sample={mode === "phone" ? sampleNumber : undefined}
          subText={subText}
          logo={plateLogo}
          layout={layout}
          className="bg-transparent md:bg-photo md:aspect-square md:p-8"
        />
        <p className="mt-2 hidden text-[13px] text-muted-foreground md:block">
          Бодит бүтээгдэхүүн өнгө, фонтын хувьд бага зэрэг ялгаатай байж болно.
        </p>
      </div>

      <div className="flex flex-col gap-4 md:col-start-2">
        {/* 1 · Options */}
        <Step n={1} title="Өнгө, хэмжээ" done={optionsDone} ref={optionsRef}>
          <VariantPicker
            product={product}
            selection={selection}
            onChange={(name, value) =>
              setSelection((s) => ({ ...s, [name]: value }))
            }
            highlightMissing={tried && missing.length > 0}
          />
          {soldOut ? (
            <p className="text-sm font-medium text-danger">
              Энэ сонголт одоогоор дууссан байна
            </p>
          ) : null}
        </Step>

        {/* 2 · Text */}
        <Step n={2} title="Хавтан дээрх бичвэр" done={textDone}>
          {phoneModeAllowed ? (
            <div
              role="radiogroup"
              aria-label="Юу бичих вэ"
              className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
            >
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
                    mode === k
                      ? "bg-background shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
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
              {mode === "phone"
                ? counter(phoneDigits, PHONE_DIGITS)
                : counter(main.length, cfg.mainMax)}
            </div>
            <div className="relative">
              <Input
                ref={mainRef}
                id={ids.main}
                value={mainText}
                onChange={(e) =>
                  setTyped(
                    mode === "phone"
                      ? formatPhone(e.target.value)
                      : e.target.value,
                  )
                }
                placeholder={mode === "phone" ? undefined : "Жишээ: BAT 1987"}
                inputMode={mode === "phone" ? "numeric" : "text"}
                autoComplete={mode === "phone" ? "tel-national" : "off"}
                enterKeyHint="next"
                onFocus={(e) =>
                  keepVisibleBelow(e.currentTarget, previewRef.current)
                }
                maxLength={
                  mode === "phone" ? PHONE_DIGITS + 1 : cfg.mainMax + 10
                }
                className="h-12 font-display text-xl tracking-[0.06em] placeholder:font-sans placeholder:text-base placeholder:tracking-normal"
                aria-invalid={
                  (tried && !!mainError) ||
                  main.length > cfg.mainMax ||
                  undefined
                }
                aria-describedby={
                  tried && mainError
                    ? ids.mainErr
                    : mode === "text"
                      ? ids.mainHelp
                      : undefined
                }
              />
              {/* The rest of the eight digits, grey, right after what is typed. */}
              {mode === "phone" ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 flex items-center whitespace-pre border border-transparent px-3.5 font-display text-xl tracking-[0.06em] text-muted-foreground/70"
                >
                  <span className="invisible">{mainText}</span>
                  {formatPhone(sampleNumber).slice(mainText.length)}
                </span>
              ) : null}
            </div>
            {tried && mainError ? (
              <p id={ids.mainErr} role="alert" className="text-sm text-danger">
                {mainError}
              </p>
            ) : mode === "text" ? (
              <p
                id={ids.mainHelp}
                className="text-[13px] text-muted-foreground"
              >
                {`Нэр, үг эсвэл улсын дугаар. ${cfg.mainMax} тэмдэгт хүртэл.`}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor={ids.sub} className="text-sm font-semibold">
                Дээд мөр{" "}
                <span className="font-normal text-muted-foreground">
                  (заавал биш)
                </span>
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
              onFocus={(e) =>
                keepVisibleBelow(e.currentTarget, previewRef.current)
              }
            />
            {subError ? (
              <p className="text-sm text-danger">{subError}</p>
            ) : null}
          </div>
        </Step>

        {/* 3 · Logo */}
        {cfg.logo ? (
          <Step n={3} title="Лого" optional done={!!logoFields}>
            <div
              role="tablist"
              aria-label="Лого хэрхэн өгөх"
              className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
            >
              {(
                [
                  ["preset", "Бэлэн", LayoutGrid],
                  ["upload", "Зургаар", Upload],
                  ["text", "Бичгээр", PenLine],
                ] as const
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={logoTab === k}
                  onClick={() => setLogoTab(k)}
                  className={cn(
                    "flex min-h-10 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors",
                    logoTab === k
                      ? "bg-background shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>

            {logoTab === "preset" ? (
              <div role="tabpanel">
                <PresetPicker
                  value={preset}
                  onChange={setPreset}
                  onSearchFocus={(el) =>
                    keepVisibleBelow(el, previewRef.current)
                  }
                  onAskInWords={(text) => {
                    setLogoTab("text");
                    if (text) setLogoRequest(`${text} лого`);
                  }}
                />
              </div>
            ) : null}

            {logoTab === "upload" ? (
              <div className="flex flex-col gap-2" role="tabpanel">
                {upload ? (
                  <div className="flex items-center gap-3 rounded-lg bg-muted p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={upload.url}
                      alt=""
                      className="size-12 rounded bg-background object-contain p-1"
                    />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-medium">{upload.name}</p>
                      <p className="text-muted-foreground">
                        {uploading
                          ? "Хуулж байна…"
                          : `${Math.round(upload.size / 1024)} КБ · хуулагдсан`}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => fileRef.current?.click()}
                    >
                      Солих
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Лого устгах"
                      onClick={() => setUpload(null)}
                    >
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
                      <span className="block font-semibold">
                        Логоны зураг оруулах
                      </span>
                      <span id={ids.logo} className="text-muted-foreground">
                        Фото, дэлгэцийн зураг ч болно ·{" "}
                        {UPLOAD_RULES.plate_logo.label.replace(
                          "Ямар ч зураг · ",
                          "",
                        )}
                      </span>
                    </span>
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => {
                    void onLogo(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            ) : null}

            {logoTab === "text" ? (
              <div className="flex flex-col gap-1.5" role="tabpanel">
                <div className="flex items-baseline justify-between">
                  <label
                    htmlFor={ids.logoReq}
                    className="text-sm font-semibold"
                  >
                    Ямар лого хүсэж байна вэ?
                  </label>
                  {counter(request.length, LOGO_REQUEST_MAX)}
                </div>
                <Input
                  id={ids.logoReq}
                  value={logoRequest}
                  onChange={(e) => setLogoRequest(e.target.value)}
                  maxLength={LOGO_REQUEST_MAX}
                  placeholder="Жишээ: instagram logo"
                  autoComplete="off"
                  enterKeyHint="done"
                  onFocus={(e) =>
                    keepVisibleBelow(e.currentTarget, previewRef.current)
                  }
                />
              </div>
            ) : null}

            {plateLogo ? (
              <div
                className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
                role="radiogroup"
                aria-label="Логоны байрлал"
              >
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
                      layout === k
                        ? "bg-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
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
                <dd
                  className={cn(
                    "min-w-0 break-words font-medium",
                    s.value === "—" && "text-muted-foreground",
                  )}
                >
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>

          <label
            htmlFor={ids.agree}
            className={cn(
              "flex cursor-pointer gap-3 rounded-lg border p-3 text-sm leading-relaxed transition-colors",
              tried && !agreed
                ? "border-danger bg-danger/5"
                : agreed
                  ? "border-foreground"
                  : "border-border",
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
            <span>
              Дугаар, бичвэрээ шалгасан. Хувийн тохиргоотой тул энэ барааг
              буцаах боломжгүйг ойлгосон.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <QuantityInput
              value={qty}
              onChange={setQty}
              max={variant?.available || 99}
            />
            <span className="text-sm text-muted-foreground">
              Нийт{" "}
              <span className="font-semibold text-foreground tabular-nums">
                {formatMNT(unitPrice * qty)}
              </span>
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
      <div className="fixed inset-x-0 bottom-0 z-30 flex in-data-keyboard:hidden gap-3 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
        {cta}
      </div>
    </div>
  );
}

/** Distance from the top of the document, ignoring transforms and scrolling. */
function documentTop(el: HTMLElement) {
  let y = 0;
  for (let e: Element | null = el; e instanceof HTMLElement; e = e.offsetParent)
    y += e.offsetTop;
  return y;
}

/**
 * How far to move the preview so it sticks to the visible top edge. Near the
 * top of the page it has not reached that edge yet and must scroll along with
 * the title: shifting it by the whole offset there held it mid-screen.
 *
 * Measured in document coordinates on purpose. With the keyboard up, iOS gives
 * `getBoundingClientRect` relative to the visible area while `sticky` works
 * from the layout viewport, so mixing the two sends the preview down the page.
 */
function pinShift(el: HTMLElement, vv: VisualViewport) {
  const parent = el.parentElement;
  const title = el.previousElementSibling;
  if (!parent || !(title instanceof HTMLElement)) return 0;
  const gap = parseFloat(getComputedStyle(el).top) || 0;
  // Where it would be without sticking: right below the title.
  const natural =
    documentTop(title) +
    title.offsetHeight +
    (parseFloat(getComputedStyle(parent).rowGap) || 0);
  const layoutTop = vv.pageTop - vv.offsetTop;
  const stuck = Math.max(natural, layoutTop + gap);
  const wanted = Math.max(natural, vv.pageTop + gap);
  // Never past the end of the form.
  const end = documentTop(parent) + parent.offsetHeight - el.offsetHeight;
  return Math.max(0, Math.round(Math.min(wanted, end) - stuck));
}

/**
 * With the on-screen keyboard up, iOS (and Android Chrome) shrink only the
 * visual viewport; `sticky` still sticks to the top of the layout viewport,
 * which the browser has panned up out of sight to show the focused field. So
 * the preview vanished exactly while typing. Shift it down so it sits at the
 * top of what is actually visible.
 */
function useKeyboardPin(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport;
    const el = ref.current;
    if (!vv || !el) return;
    // The viewport's numbers alone cannot be trusted: after the keyboard
    // closes, iOS 26 may keep reporting the old offset and height, which left
    // the preview hanging mid-screen. No field in use means no shift.
    let typing = isTextField(document.activeElement);
    let applied = 0;
    let timer: number | undefined;
    const update = () => {
      const off =
        typing && keyboardOpen(vv) && window.innerWidth < 768
          ? pinShift(el, vv)
          : 0;
      if (off === applied) return;
      applied = off;
      el.style.transform = off ? `translateY(${off}px)` : "";
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!isTextField(e.target)) return;
      window.clearTimeout(timer);
      typing = true;
      update();
    };
    // Hold the place until the keyboard has slid away (or focus moved on).
    const onFocusOut = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        typing = isTextField(document.activeElement);
        update();
      }, 300);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("scroll", update, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.clearTimeout(timer);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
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
    if (document.activeElement !== field) return;
    const vv = window.visualViewport;
    // Positions within the visible area; see pinShift for why not client rects.
    const top = preview.offsetHeight + 36;
    const bottom = (vv?.height ?? window.innerHeight) - 16;
    const y = documentTop(field) - (vv?.pageTop ?? window.scrollY);
    // Already visible: a second movement right after the browser's own reads as
    // a stutter. When it is needed, bring the label above the input along.
    if (y < top || y + field.offsetHeight > bottom)
      window.scrollBy({ top: y - 32 - top, behavior: "smooth" });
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
    <section
      ref={ref}
      aria-labelledby={headingId}
      className="flex scroll-mt-48 flex-col gap-4 rounded-lg border p-4 sm:p-5"
    >
      <h2
        id={headingId}
        className="flex items-center gap-3 text-lg font-semibold"
      >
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
        {optional ? (
          <span className="text-sm font-normal text-muted-foreground">
            (заавал биш)
          </span>
        ) : null}
        {done ? <span className="sr-only">· бөглөгдсөн</span> : null}
      </h2>
      {children}
    </section>
  );
}
