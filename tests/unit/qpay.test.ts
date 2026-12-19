import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("qpay", async () => {
  const { isPaidInFull } = await import("@/lib/integrations/qpay");
  it("requires PAID rows covering the amount", () => {
    const rows = (s: string, a: number) => ({ payment_id: "1", payment_status: s, payment_amount: a, payment_currency: "MNT" });
    expect(isPaidInFull({ count: 1, paid_amount: 0, rows: [rows("PAID", 50000)] }, 50000)).toBe(true);
    expect(isPaidInFull({ count: 1, paid_amount: 0, rows: [rows("NEW", 50000)] }, 50000)).toBe(false);
    expect(isPaidInFull({ count: 1, paid_amount: 0, rows: [rows("PAID", 40000)] }, 50000)).toBe(false);
  });
});
