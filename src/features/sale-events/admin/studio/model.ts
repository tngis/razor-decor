import { formatDayLabel } from "@/lib/delivery";
import { formatMNT } from "@/lib/format";
import { discountPercent, productSale } from "../../types";
import { fromUbInput, previewSalePrice, type OtherEvent, type PickerProduct, type SaleEventInput, type SaleItemInput, type SaleStatus } from "../schema";

// What the steps of the event studio know and say. No React in here, so it is tested as it is.

export const STEPS = ["basics", "products", "look", "review"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABEL: Record<Step, string> = {
  basics: "Үндсэн",
  products: "Бараа, хямдрал",
  look: "Дэлгүүрт харагдах",
  review: "Шалгаад нийтлэх",
};

export const STEP_HINT: Record<Step, string> = {
  basics: "Нэр, хугацаа.",
  products: "Аль бараа, аль хувилбар хэдээр хямдрах вэ.",
  look: "Харагдац дээр баннер, текстээ шууд засна.",
  review: "Гол мэдээллээ шалгаад нийтэлнэ.",
};

/** An event while it is edited. Numbers are kept as they were typed, so an emptied field stays empty. */
export type DraftItem = Omit<SaleItemInput, "value"> & { value: string };
export type Draft = Pick<SaleEventInput, "name" | "description" | "bannerUrl" | "startsAt" | "endsAt"> & { priority: string; items: DraftItem[] };
export type Products = ReadonlyMap<string, PickerProduct>;

export function toDraft(e: SaleEventInput): Draft {
  return {
    name: e.name,
    description: e.description,
    bannerUrl: e.bannerUrl,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    priority: String(e.priority),
    items: e.items.map((i) => ({ ...i, value: String(i.value) })),
  };
}

const num = (typed: string) => (typed.trim() === "" ? NaN : Number(typed));

/** What is sent to be saved. A discount left empty becomes NaN, which the schema refuses with its own message. */
export function toInput(d: Draft, id: string | undefined, isActive: boolean): SaleEventInput {
  return { ...d, id, isActive, priority: num(d.priority), items: d.items.map((i) => ({ ...i, value: num(i.value) })) };
}

/* ---- Discounts ---- */

/** «20%», «5,000₮». */
export const discountLabel = (type: SaleItemInput["discountType"], value: number | string) => (type === "percent" ? `${value}%` : formatMNT(Number(value)));

export function isDiscount(type: SaleItemInput["discountType"], typed: string): boolean {
  const n = num(typed);
  return Number.isInteger(n) && n >= 1 && (type === "fixed" || n <= 90);
}

/** What has to be put right before the item can be saved, or null. */
export function itemProblem(item: DraftItem): string | null {
  if (!isDiscount(item.discountType, item.value)) return item.discountType === "percent" ? "1–90 хувь бичнэ үү" : "Хасах дүнгээ бичнэ үү";
  if (item.scope === "variants" && !item.variantIds.length) return "Дор хаяж нэг хувилбар сонгоно уу";
  return null;
}

/** The product's variants with the price the item gives them; `sale` is null where the price stays as it is, or nobody sees it. */
export function pricedVariants(item: DraftItem, p: PickerProduct) {
  const valid = isDiscount(item.discountType, item.value);
  return p.variants.map((v) => {
    const on = item.scope === "all" ? v.isActive : item.variantIds.includes(v.id);
    return { ...v, on, sale: on && valid && v.isActive ? previewSalePrice(v.price, item.discountType, num(item.value)) : null };
  });
}

/** What the shop's card will say of the product, by the shop's own rule. Null when it will say nothing. */
export const cardSale = (item: DraftItem, p: PickerProduct) =>
  productSale({
    variants: pricedVariants(item, p)
      .filter((v) => v.isActive)
      .map((v) => ({ price: v.price, sale: v.sale === null ? null : { salePrice: v.sale, eventId: "", eventName: "", endsAt: "" } })),
  });

type Span = readonly [low: number, high: number];
const spanOf = (values: number[]): Span => [Math.min(...values), Math.max(...values)];

/** Prices before and after, and by how many percent, over the variants the item makes cheaper. Null when it lowers none. */
export function priceChange(item: DraftItem, p: PickerProduct): { before: Span; after: Span; percent: Span } | null {
  const lowered = pricedVariants(item, p).flatMap((v) => (v.sale === null ? [] : [{ price: v.price, sale: v.sale }]));
  if (!lowered.length) return null;
  return {
    before: spanOf(lowered.map((v) => v.price)),
    after: spanOf(lowered.map((v) => v.sale)),
    percent: spanOf(lowered.map((v) => (item.discountType === "percent" ? num(item.value) : discountPercent(v.price, v.sale)))),
  };
}

/** «45,000₮», «45,000–60,000₮». */
export const moneySpan = ([low, high]: Span) => (low === high ? formatMNT(low) : `${formatMNT(low).slice(0, -1)}–${formatMNT(high)}`);

/** By how much the whole event lowers prices: «20%», «10–30%», or null when it lowers none. */
export function discountSpan(items: readonly DraftItem[], products: Products): string | null {
  const percents = items.flatMap((i) => {
    const p = products.get(i.productId);
    return (p && priceChange(i, p)?.percent) ?? [];
  });
  if (!percents.length) return null;
  const [low, high] = spanOf(percents);
  return low === high ? `${low}%` : `${low}–${high}%`;
}

/** The other open events a product is in at the same time, by product id. */
export function overlaps(d: Draft, others: readonly OtherEvent[], products: Products): Map<string, OtherEvent[]> {
  const found = new Map<string, OtherEvent[]>();
  const start = fromUbInput(d.startsAt);
  const end = fromUbInput(d.endsAt);
  if (!start || !end) return found;
  for (const o of others) {
    if (!(Date.parse(o.startsAt) < Date.parse(end) && Date.parse(start) < Date.parse(o.endsAt))) continue;
    for (const item of d.items) {
      const mine = item.scope === "all" ? (products.get(item.productId)?.variants.map((v) => v.id) ?? []) : item.variantIds;
      if (o.productIds.includes(item.productId) || mine.some((id) => o.variantIds.includes(id))) {
        found.set(item.productId, [...(found.get(item.productId) ?? []), o]);
      }
    }
  }
  return found;
}

/* ---- What is still missing ---- */

/** An `error` keeps the event from being published, a `warn` does not, a `note` only tells. */
export type Issue = { step: Step; level: "error" | "warn" | "note"; text: string };

export function checkDraft(d: Draft, { products, overlapping, enabled, now }: { products: Products; overlapping: number; enabled: boolean; now: number }): Issue[] {
  const issues: Issue[] = [];
  const add = (step: Step, level: Issue["level"], text: string) => issues.push({ step, level, text });

  if (!d.name.trim()) add("basics", "error", "Нэр оруулаагүй");
  const start = fromUbInput(d.startsAt);
  const end = fromUbInput(d.endsAt);
  if (!start || !end) add("basics", "error", "Хугацаа сонгоогүй");
  else if (end <= start) add("basics", "error", "Дуусах цаг эхлэхээс өмнө байна");
  else if (Date.parse(end) <= now) add("basics", "error", "Дуусах хугацаа өнгөрсөн байна");
  if (!(Math.abs(num(d.priority)) <= 1000 && Number.isInteger(num(d.priority)))) add("basics", "error", "Эрэмбэ −1000-аас 1000 хүртэл бүхэл тоо байна");

  const count = (test: (i: DraftItem, p: PickerProduct | undefined) => boolean) => d.items.filter((i) => test(i, products.get(i.productId))).length;
  if (!d.items.length) add("products", "error", "Бараа сонгоогүй — дор хаяж нэг бараа хэрэгтэй");
  const gone = count((_, p) => !p);
  if (gone) add("products", "error", `${gone} бараа каталогоос устсан — жагсаалтаас хасна уу`);
  const wrong = count((i, p) => !!p && itemProblem(i) !== null);
  if (wrong) add("products", "error", `${wrong} барааны хямдрал дутуу — улаан мөрүүдийг засна уу`);
  const useless = count((i, p) => !!p && itemProblem(i) === null && p.variants.length > 0 && !priceChange(i, p));
  if (useless) add("products", "warn", `${useless} барааны үнэ буурахгүй — хасах дүн нь үнээс их, эсвэл хувилбар нь идэвхгүй байна`);
  const hidden = count((_, p) => !!p && !p.isActive);
  if (hidden) add("products", "warn", `${hidden} бараа дэлгүүрт идэвхгүй тул харагдахгүй`);
  if (overlapping) add("products", "warn", `${overlapping} бараа өөр арга хэмжээтэй давхцаж байна — аль хямд үнэ нь үйлчилнэ`);

  if (!d.bannerUrl) add("look", "note", "Баннер алга — хямдралын хуудсанд зөвхөн нэр нь гарна");
  if (!enabled) add("review", "warn", "Арга хэмжээ унтраалттай байна: нийтэлсэн ч дэлгүүрт үйлчлэхгүй");
  return issues;
}

export const hasError = (issues: readonly Issue[]) => issues.some((i) => i.level === "error");

/** ✓, still to do, or something to look at. `saved` is false until the event exists. */
export function stepState(step: Step, issues: readonly Issue[], status: SaleStatus | null): "done" | "todo" | "attention" {
  if (!status) return "todo";
  if (step === "review") return status === "draft" || status === "stopped" ? "todo" : "done";
  const own = issues.filter((i) => i.step === step);
  if (own.some((i) => i.level !== "note")) return "attention";
  return own.length ? "todo" : "done";
}

/** Where the studio opens: the step in the address, the first thing missing from a draft, else the overview. */
export function openingStep(asked: string | undefined, issues: readonly Issue[], status: SaleStatus | null): Step {
  if (!status) return "basics";
  const step = STEPS.find((s) => s === asked);
  if (step) return step;
  if (status === "draft") return STEPS.find((s) => issues.some((i) => i.step === s && i.level === "error")) ?? "review";
  return "review";
}

/* ---- Time ---- */

const isWholeDays = (startsAt: string, endsAt: string) => startsAt.endsWith("T00:00") && endsAt.endsWith("T23:59");

/** «2026.12.21–2027.01.02»; with the hours when they are not the whole day's. Both in Ulaanbaatar time. */
export function periodLabel(startsAt: string, endsAt: string): string {
  const day = (s: string) => s.slice(0, 10).replaceAll("-", ".");
  if (isWholeDays(startsAt, endsAt)) return `${day(startsAt)}–${day(endsAt)}`;
  return `${day(startsAt)} ${startsAt.slice(11)} – ${day(endsAt)} ${endsAt.slice(11)}`;
}

/** «13 хоног», «2 хоног 6 цаг», «5 цаг 30 минут», or null while the dates make no period. */
export function periodLength(startsAt: string, endsAt: string): string | null {
  const start = fromUbInput(startsAt);
  const end = fromUbInput(endsAt);
  if (!start || !end || end <= start) return null;
  // 23:59 is written for «to the end of the day».
  const minutes = (Date.parse(end) - Date.parse(start)) / 60_000 + (endsAt.endsWith("23:59") ? 1 : 0);
  const parts = [
    [Math.floor(minutes / 1440), "хоног"],
    [Math.floor((minutes % 1440) / 60), "цаг"],
    [minutes % 60, "минут"],
  ] as const;
  return parts
    .filter(([n]) => n > 0)
    .slice(0, 2)
    .map(([n, unit]) => `${n} ${unit}`)
    .join(" ");
}

/** «12/21, Даваа 00:00». */
export const momentLabel = (local: string) => (fromUbInput(local) ? `${formatDayLabel(local.slice(0, 10))} ${local.slice(11)}` : null);

export type Moment = { key: "now" | "start" | "end"; when: string; lines: string[] };

/** What happens in the shop, and when. The present comes where it is: before the start, in between, or after. */
export function timeline(d: Draft, { status, products, enabled, now }: { status: SaleStatus; products: Products; enabled: boolean; now: number }): Moment[] {
  const span = discountSpan(d.items, products);
  const name = d.name.trim() || "Арга хэмжээ";
  const off = status === "draft" || status === "stopped";
  const started = Date.parse(fromUbInput(d.startsAt) ?? "") <= now;

  const start: Moment = {
    key: "start",
    when: off && started ? "Нийтэлмэгц" : (momentLabel(d.startsAt) ?? "Эхлэх цаг"),
    lines: [
      !d.items.length ? "Бараа сонгоогүй байна." : span ? `${d.items.length} барааны үнэ ${span} буурна.` : `${d.items.length} бараа сонгосон ч үнэ нь буурахгүй байна.`,
      "Барааны картад хасалтын хувь, дуусах хүртэлх тоолуур гарна.",
      `Хямдралын хуудсанд «${name}»${d.bannerUrl ? " баннертайгаа" : ""} гарна.`,
    ],
  };
  const end: Moment = { key: "end", when: momentLabel(d.endsAt) ?? "Дуусах цаг", lines: ["Үнэ өөрөө буцаж, хямдралын хуудаснаас алга болно."] };
  const present: Moment = {
    key: "now",
    when: "Одоо",
    lines: [
      {
        draft: "Ноорог — дэлгүүрт юу ч өөрчлөгдөөгүй.",
        stopped: "Зогсоосон — бараа үндсэн үнээрээ зарагдаж байна.",
        scheduled: "Товлосон — эхлэх цагтаа өөрөө эхэлнэ.",
        live: enabled ? "Идэвхтэй — хямдрал дэлгүүрт үйлчилж байна." : "Нийтэлсэн — арга хэмжээ унтраалттай тул дэлгүүрт үйлчлэхгүй байна.",
        ended: "Дууссан — бараа үндсэн үнээрээ зарагдаж байна.",
      }[status],
    ],
  };
  if (status === "live") return [start, present, end];
  if (status === "ended") return [start, end, present];
  return [present, start, end];
}
