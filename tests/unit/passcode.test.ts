import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ OTP_TOKEN_SECRET: "x".repeat(32) }) }));
const { hasFreshOtp, passcodeToPassword } = await import("@/lib/passcode");

describe("passcode", () => {
  it("never uses the passcode itself as the password", () => {
    expect(passcodeToPassword("1234")).toMatch(/^[0-9a-f]{64}$/);
    expect(passcodeToPassword("1234")).toBe(passcodeToPassword("1234"));
    expect(passcodeToPassword("1234")).not.toBe(passcodeToPassword("1235"));
  });
  it("accepts only a recent SMS sign-in as proof", () => {
    const now = 1_800_000_000_000;
    const s = now / 1000;
    expect(hasFreshOtp([{ method: "otp", timestamp: s - 60 }], now)).toBe(true);
    expect(hasFreshOtp([{ method: "otp", timestamp: s - 16 * 60 }], now)).toBe(false);
    expect(hasFreshOtp([{ method: "password", timestamp: s }], now)).toBe(false);
    expect(hasFreshOtp(undefined, now)).toBe(false);
  });
});
