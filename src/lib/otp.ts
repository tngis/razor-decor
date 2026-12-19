import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";

export type OtpPurpose = "guest_checkout" | "cnc" | "track";

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

function hmac(data: string) {
  return createHmac("sha256", serverEnv().OTP_TOKEN_SECRET).update(data).digest();
}

export function generateCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashCode(phone: string, purpose: OtpPurpose, code: string) {
  return hmac(`otp:${phone}:${purpose}:${code}`).toString("hex");
}

export function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Short-lived proof that `phone` was verified for `purpose`. */
export function signPhoneToken(phone: string, purpose: OtpPurpose, ttlSeconds = 30 * 60) {
  const payload = b64(JSON.stringify({ p: phone, u: purpose, e: Math.floor(Date.now() / 1000) + ttlSeconds }));
  return `${payload}.${b64(hmac(payload))}`;
}

export function verifyPhoneToken(token: string | undefined, phone: string, purpose: OtpPurpose) {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = hmac(payload);
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { p: string; u: string; e: number };
    return data.p === phone && data.u === purpose && data.e > Date.now() / 1000;
  } catch {
    return false;
  }
}

/** Unguessable access token for a guest's order/CNC pages (sent in the SMS link). */
export function signAccess(kind: "order" | "cnc", id: string) {
  return b64(hmac(`access:${kind}:${id}`)).slice(0, 32);
}

export function verifyAccess(kind: "order" | "cnc", id: string, token: string | null | undefined) {
  if (!token) return false;
  const expected = signAccess(kind, id);
  return token.length === expected.length && timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}
