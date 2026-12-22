import "server-only";
import { createHmac } from "node:crypto";
import { serverEnv } from "@/lib/env";

export const PASSCODE_RE = /^\d{4}$/;

/** After the SMS code, this long to choose a passcode. */
export const OTP_FRESH_SECONDS = 15 * 60;

/**
 * The Supabase password behind a 4-digit passcode (Vonscent). Peppered on the
 * server, so passcodes can only be tried through /api/auth/login, which counts
 * attempts, and never against Supabase directly with the public key.
 * Changing OTP_TOKEN_SECRET invalidates every passcode (reset by SMS).
 */
export function passcodeToPassword(passcode: string) {
  return createHmac("sha256", serverEnv().OTP_TOKEN_SECRET).update(`passcode:${passcode}`).digest("hex");
}

/**
 * Was this session opened with an SMS code just now? `amr` in the signed token
 * keeps the time of the original sign-in, so a session left open somewhere
 * cannot be used to change the passcode.
 */
export function hasFreshOtp(amr: unknown, now = Date.now()) {
  return (
    Array.isArray(amr) &&
    amr.some((m: { method?: string; timestamp?: number }) => m?.method === "otp" && typeof m.timestamp === "number" && now / 1000 - m.timestamp < OTP_FRESH_SECONDS)
  );
}
