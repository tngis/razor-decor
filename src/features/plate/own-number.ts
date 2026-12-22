"use client";

import { useSession } from "@/features/auth/use-session";

export const PHONE_DIGITS = 8;

/** The signed-in customer's own number, 8 digits; "" for a guest or until the session is known. */
export function useOwnNumber(): string {
  const { user } = useSession();
  const digits = (user?.phone ?? "").replace(/\D/g, "").slice(-PHONE_DIGITS);
  return digits.length === PHONE_DIGITS ? digits : "";
}
