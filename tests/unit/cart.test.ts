import { describe, expect, it } from "vitest";
import { cartTotals, lineKey } from "@/features/cart/store";

describe("cart", () => {
  it("keeps differently customised plates on separate lines", () => {
    expect(lineKey("v1")).toBe("v1");
    expect(lineKey("v1", { mainText: "9911 2233" })).not.toBe(lineKey("v1", { mainText: "8811 2233" }));
  });

  it("totals and points (1%)", () => {
    const items = [
      { unitPrice: 120000, quantity: 2 },
      { unitPrice: 35500, quantity: 1 },
    ] as Parameters<typeof cartTotals>[0];
    expect(cartTotals(items)).toEqual({ subtotal: 275500, count: 3, pointsToEarn: 2755 });
  });
});
