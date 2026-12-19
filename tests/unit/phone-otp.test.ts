import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

beforeAll(() => {
  Object.assign(process.env, {
    SUPABASE_SERVICE_ROLE_KEY: "x",
    OTP_TOKEN_SECRET: "test-secret-test-secret-test-secret-123",
    QPAY_CLIENT_ID: "x",
    QPAY_CLIENT_SECRET: "x",
    QPAY_INVOICE_CODE: "x",
    QPAY_CALLBACK_SECRET: "xxxxxxxxxxxxxxxx",
  });
});

describe("phone", async () => {
  const { normalizePhone, phoneSchema, toE164 } = await import("@/lib/phone");
  it("normalizes local and E.164 forms", () => {
    expect(normalizePhone("+976 9911-2233")).toBe("99112233");
    expect(toE164("9911 2233")).toBe("+97699112233");
    expect(phoneSchema.safeParse("5511 2233").success).toBe(false);
  });
});

describe("otp tokens", async () => {
  const otp = await import("@/lib/otp");
  it("verifies phone tokens for the same phone and purpose only", () => {
    const t = otp.signPhoneToken("99112233", "guest_checkout");
    expect(otp.verifyPhoneToken(t, "99112233", "guest_checkout")).toBe(true);
    expect(otp.verifyPhoneToken(t, "88112233", "guest_checkout")).toBe(false);
    expect(otp.verifyPhoneToken(t, "99112233", "cnc")).toBe(false);
    expect(otp.verifyPhoneToken(t + "x", "99112233", "guest_checkout")).toBe(false);
  });

  it("rejects expired tokens", () => {
    const t = otp.signPhoneToken("99112233", "cnc", -1);
    expect(otp.verifyPhoneToken(t, "99112233", "cnc")).toBe(false);
  });

  it("hashes codes deterministically and compares safely", () => {
    const h = otp.hashCode("99112233", "cnc", "123456");
    expect(otp.safeEqualHex(h, otp.hashCode("99112233", "cnc", "123456"))).toBe(true);
    expect(otp.safeEqualHex(h, otp.hashCode("99112233", "cnc", "123457"))).toBe(false);
  });

  it("signs order access links", () => {
    const id = "2383215c-9996-41f6-abf9-eb62c839abcd";
    expect(otp.verifyAccess("order", id, otp.signAccess("order", id))).toBe(true);
    expect(otp.verifyAccess("cnc", id, otp.signAccess("order", id))).toBe(false);
  });
});
