import { describe, expect, it } from "vitest";
import { saleStatus, type PickerProduct, type SaleEventInput } from "@/features/sale-events/admin/schema";
import {
  cardSale,
  checkDraft,
  discountSpan,
  itemProblem,
  moneySpan,
  openingStep,
  overlaps,
  periodLabel,
  periodLength,
  priceChange,
  stepState,
  timeline,
  toDraft,
  toInput,
  type Draft,
  type DraftItem,
} from "@/features/sale-events/admin/studio/model";
import { discountPercent } from "@/features/sale-events/types";

const NOW = Date.parse("2026-12-24T04:00:00Z"); // 12:00 in Ulaanbaatar

const product = (id: string, prices: number[], more: Partial<PickerProduct> = {}): PickerProduct => ({
  id,
  name: id,
  category: null,
  isActive: true,
  imageUrl: null,
  variants: prices.map((price, i) => ({ id: `${id}-${i}`, label: String(i), sku: `${id}-${i}`, price, isActive: true })),
  ...more,
});
const products = new Map([product("a", [10_000, 20_000]), product("b", [5_000]), product("off", [9_000], { isActive: false })].map((p) => [p.id, p]));

const item = (productId: string, more: Partial<DraftItem> = {}): DraftItem => ({ productId, scope: "all", variantIds: [], discountType: "percent", value: "20", ...more });
const draft = (more: Partial<Draft> = {}): Draft => ({
  name: "Шинэ жил",
  description: "",
  bannerUrl: "/b.jpg",
  startsAt: "2026-12-25T00:00",
  endsAt: "2027-01-02T23:59",
  priority: "0",
  items: [item("a")],
  ...more,
});
const check = (d: Draft, more = {}) => checkDraft(d, { products, overlapping: 0, enabled: true, now: NOW, ...more });

describe("draft", () => {
  it("comes back from the form as it went in", () => {
    const saved: SaleEventInput = { ...draft(), id: "x", isActive: true, priority: 5, items: [{ productId: "a", scope: "variants", variantIds: ["a-1"], discountType: "fixed", value: 500 }] };
    expect(toInput(toDraft(saved), "x", true)).toEqual(saved);
  });
  it("does not turn an emptied number into 0", () => {
    const input = toInput(draft({ priority: "", items: [item("a", { value: " " })] }), undefined, false);
    expect(input.priority).toBeNaN();
    expect(input.items[0].value).toBeNaN();
  });
});

describe("discounts", () => {
  it("finds what an item misses", () => {
    expect(itemProblem(item("a"))).toBeNull();
    for (const value of ["", "0", "91", "12.5", "-3"]) expect(itemProblem(item("a", { value }))).toContain("хувь");
    expect(itemProblem(item("a", { discountType: "fixed", value: "150000" }))).toBeNull();
    expect(itemProblem(item("a", { scope: "variants" }))).toContain("хувилбар");
  });
  it("shows prices before and after", () => {
    expect(priceChange(item("a"), products.get("a")!)).toEqual({ before: [10_000, 20_000], after: [8_000, 16_000], percent: [20, 20] });
    const one = item("a", { scope: "variants", variantIds: ["a-1"], discountType: "fixed", value: "5000" });
    expect(priceChange(one, products.get("a")!)).toEqual({ before: [20_000, 20_000], after: [15_000, 15_000], percent: [25, 25] });
    expect(priceChange(item("b", { discountType: "fixed", value: "5000" }), products.get("b")!)).toBeNull();
  });
  it("leaves out a variant nobody sees", () => {
    const [first, second] = product("a", [10_000, 20_000]).variants;
    const p = product("a", [], { variants: [first, { ...second, isActive: false }] });
    expect(priceChange(item("a", { scope: "variants", variantIds: ["a-1"] }), p)).toBeNull();
    expect(priceChange(item("a", { scope: "variants", variantIds: ["a-0", "a-1"] }), p)?.after).toEqual([8_000, 8_000]);
    expect(cardSale(item("a", { scope: "variants", variantIds: ["a-1"] }), p)).toBeNull();
  });
  it("says on the card what the shop says", () => {
    // Only the dearer of the two gets cheaper: the shop's «from» price stays, and nothing is struck out.
    const one = cardSale(item("a", { scope: "variants", variantIds: ["a-1"], value: "25" }), products.get("a")!);
    expect(one).toMatchObject({ minPrice: 10_000, minBasePrice: 10_000, hasRange: true, maxPercent: 25 });
    expect(cardSale(item("a"), products.get("a")!)).toMatchObject({ minPrice: 8_000, minBasePrice: 10_000, hasRange: true, maxPercent: 20 });
    expect(cardSale(item("b"), products.get("b")!)).toMatchObject({ minPrice: 4_000, minBasePrice: 5_000, hasRange: false });
  });
  it("sums up the whole event", () => {
    expect(discountSpan([item("a"), item("b", { value: "5" })], products)).toBe("5–20%");
    expect(discountSpan([item("a"), item("gone")], products)).toBe("20%");
    expect(discountSpan([], products)).toBeNull();
    expect(moneySpan([8_000, 16_000])).toBe("8,000–16,000₮");
    expect(moneySpan([8_000, 8_000])).toBe("8,000₮");
  });
  it("does not lose a percent to rounding", () => {
    for (let p = 1; p <= 90; p++) expect(discountPercent(100_000, 100_000 - p * 1_000)).toBe(p);
  });
});

describe("overlaps", () => {
  const other = { id: "o", name: "Хавар", startsAt: "2027-01-01T00:00:00Z", endsAt: "2027-02-01T00:00:00Z", productIds: ["b"], variantIds: ["a-1"] };
  it("names the event a product is also in", () => {
    const d = draft({ items: [item("a"), item("b"), item("off")] });
    expect([...overlaps(d, [other], products)]).toEqual([["a", [other]], ["b", [other]]]);
  });
  it("looks at the chosen variants and at the dates", () => {
    expect(overlaps(draft({ items: [item("a", { scope: "variants", variantIds: ["a-0"] })] }), [other], products).size).toBe(0);
    expect(overlaps(draft({ endsAt: "2026-12-30T23:59", items: [item("b")] }), [other], products).size).toBe(0);
  });
});

describe("checklist", () => {
  it("has nothing to say about a finished draft", () => expect(check(draft())).toEqual([]));
  it("keeps an unfinished one from being published", () => {
    const texts = (d: Draft) => check(d).filter((i) => i.level === "error").map((i) => i.text);
    expect(texts(draft({ name: " ", startsAt: "", items: [] }))).toHaveLength(3);
    expect(texts(draft({ endsAt: "2026-12-24T23:59" }))).toEqual(["Дуусах цаг эхлэхээс өмнө байна"]);
    expect(texts(draft({ startsAt: "2026-12-01T00:00", endsAt: "2026-12-24T11:59" }))).toEqual(["Дуусах хугацаа өнгөрсөн байна"]);
    expect(texts(draft({ items: [item("a", { value: "" }), item("gone")] }))).toHaveLength(2);
  });
  it("only warns about the rest", () => {
    const issues = check(draft({ bannerUrl: "", items: [item("b", { discountType: "fixed", value: "9000" }), item("off")] }), { overlapping: 1, enabled: false });
    expect(issues.map((i) => i.level)).toEqual(["warn", "warn", "warn", "note", "warn"]);
  });
  it("marks the steps and opens the right one", () => {
    const issues = check(draft({ bannerUrl: "", items: [] }));
    expect(stepState("basics", issues, null)).toBe("todo");
    expect(stepState("basics", issues, "draft")).toBe("done");
    expect(stepState("products", issues, "draft")).toBe("attention");
    expect(stepState("look", issues, "draft")).toBe("todo");
    expect(openingStep(undefined, issues, "draft")).toBe("products");
    expect(openingStep(undefined, issues, "live")).toBe("review");
    expect(openingStep("look", issues, "live")).toBe("look");
    expect(openingStep("look", issues, null)).toBe("basics");
    expect(openingStep("nonsense", check(draft()), "draft")).toBe("review");
  });
});

describe("time", () => {
  it("tells the state of an event", () => {
    const e = { is_active: true, starts_at: "2026-12-24T00:00:00Z", ends_at: "2026-12-25T00:00:00Z" };
    expect(saleStatus(e, false, NOW)).toBe("live");
    expect(saleStatus(e, false, Date.parse(e.starts_at) - 1)).toBe("scheduled");
    expect(saleStatus(e, false, Date.parse(e.ends_at))).toBe("ended");
    expect(saleStatus({ ...e, is_active: false }, false, NOW)).toBe("draft");
    expect(saleStatus({ ...e, is_active: false }, true, NOW)).toBe("stopped");
  });
  it("writes a period", () => {
    expect(periodLabel("2026-12-21T00:00", "2027-01-02T23:59")).toBe("2026.12.21–2027.01.02");
    expect(periodLabel("2026-12-21T10:00", "2026-12-21T18:30")).toBe("2026.12.21 10:00 – 2026.12.21 18:30");
    expect(periodLength("2026-12-21T00:00", "2027-01-02T23:59")).toBe("13 хоног");
    expect(periodLength("2026-12-21T10:00", "2026-12-23T16:00")).toBe("2 хоног 6 цаг");
    expect(periodLength("2026-12-21T10:00", "2026-12-21T15:30")).toBe("5 цаг 30 минут");
    expect(periodLength("2026-12-21T10:00", "2026-12-21T10:00")).toBeNull();
    expect(periodLength("", "2026-12-21T10:00")).toBeNull();
  });
  it("puts the present in its place", () => {
    const keys = (status: "draft" | "live" | "ended") => timeline(draft(), { status, products, enabled: true, now: NOW }).map((m) => m.key);
    expect(keys("draft")).toEqual(["now", "start", "end"]);
    expect(keys("live")).toEqual(["start", "now", "end"]);
    expect(keys("ended")).toEqual(["start", "end", "now"]);
    expect(timeline(draft({ startsAt: "2026-12-01T00:00" }), { status: "draft", products, enabled: true, now: NOW })[1].when).toBe("Нийтэлмэгц");
    expect(timeline(draft(), { status: "draft", products, enabled: true, now: NOW })[1].when).toBe("12/25, Баасан 00:00");
    expect(timeline(draft(), { status: "live", products, enabled: false, now: NOW })[1].lines[0]).toContain("унтраалттай");
  });
});
