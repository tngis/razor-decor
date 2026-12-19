import { z } from "zod";

/** Mongolian mobile numbers: 8 digits starting with 6, 7, 8 or 9. */
export const MN_PHONE_RE = /^[6-9]\d{7}$/;

export function normalizePhone(input: string): string {
  return input.replace(/\D/g, "").slice(-8);
}

export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .refine((v) => MN_PHONE_RE.test(v), { message: "Утасны дугаар 8 оронтой байна" });

/** Supabase Auth expects E.164. */
export function toE164(phone: string): string {
  return `+976${normalizePhone(phone)}`;
}

export function maskPhone(phone: string): string {
  const p = normalizePhone(phone);
  return p.length === 8 ? `${p.slice(0, 2)}**-**${p.slice(6)}` : p;
}
