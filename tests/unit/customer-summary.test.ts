import { describe, expect, it } from "vitest";
import { monthlySpend, summarizeCustomer, type SummaryOrder } from "@/features/admin/customers/summary";

const now = new Date("2026-12-24T04:00:00Z");
const order = (status: SummaryOrder["status"], created_at: string, total = 100, paid = status !== "pending_payment"): SummaryOrder => ({
  status,
  total,
  created_at,
  paid_at: paid ? created_at : null,
});

describe("summarizeCustomer", () => {
  it("counts only money that stayed with the shop", () => {
    const s = summarizeCustomer(
      [
        order("delivered", "2026-12-01T00:00:00Z", 500),
        order("paid", "2026-12-20T00:00:00Z", 300),
        order("pending_payment", "2026-12-23T00:00:00Z", 900),
        order("cancelled", "2026-12-10T00:00:00Z", 700),
        order("cancelled", "2026-12-11T00:00:00Z", 700, false),
        order("returned", "2026-11-10T00:00:00Z", 700),
      ],
      now,
    );
    expect(s).toMatchObject({ total: 6, paid: 2, unpaid: 1, cancelled: 2, returned: 1, spend: 800, segment: "repeat" });
    // Cancelled before paying leaves nothing to give back.
    expect(s.refundDue).toBe(1);
    // An unpaid order is still the last time they ordered.
    expect(s.lastOrderAt).toBe("2026-12-23T00:00:00Z");
  });

  it("tells new, dormant and never-bought customers apart", () => {
    expect(summarizeCustomer([], now)).toMatchObject({ segment: "none", spend: 0, lastOrderAt: null });
    expect(summarizeCustomer([order("pending_payment", "2026-12-20T00:00:00Z")], now).segment).toBe("none");
    expect(summarizeCustomer([order("paid", "2026-12-20T00:00:00Z")], now).segment).toBe("new");
    expect(summarizeCustomer([order("paid", "2026-08-01T00:00:00Z"), order("paid", "2026-07-01T00:00:00Z")], now).segment).toBe("dormant");
  });
});

describe("monthlySpend", () => {
  it("lists twelve months ending with this one, quiet ones included", () => {
    const m = monthlySpend([order("paid", "2026-10-05T00:00:00Z", 250), order("delivered", "2026-10-06T00:00:00Z", 50)], now);
    expect(m).toHaveLength(12);
    expect(m[0]).toMatchObject({ key: "2026.01", month: 1, total: 0 });
    expect(m[9]).toEqual({ key: "2026.10", month: 10, total: 300, orders: 2 });
    expect(m[11].key).toBe("2026.12");
  });

  it("goes by Ulaanbaatar's calendar and skips money that was not kept", () => {
    // 17:00 UTC on 30 November is already 1 December in Ulaanbaatar.
    const m = monthlySpend([order("paid", "2026-11-30T17:00:00Z", 10), order("cancelled", "2026-12-02T00:00:00Z", 999), order("paid", "2025-12-15T00:00:00Z", 999)], now);
    expect(m[11]).toMatchObject({ total: 10, orders: 1 });
    expect(m[10].orders).toBe(0);
    expect(m.reduce((sum, x) => sum + x.total, 0)).toBe(10);
  });
});
