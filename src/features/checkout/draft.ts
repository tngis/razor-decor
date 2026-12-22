import type { ShipAddress } from "./address";

/**
 * What was typed into the checkout form (Vonscent). The form lives in React
 * state, so coming back from the payment page, signing in half way or a reload
 * used to hand back an empty form. Kept in sessionStorage: this tab only, gone
 * when it closes, and cleared once the order is paid or the customer signs out.
 */
const KEY = "rd-checkout-draft";

export type CheckoutDraft = {
  method: "delivery" | "pickup";
  choice: string;
  address: ShipAddress;
  deliverOn: string;
  note: string;
  customerName: string;
  phone: string;
  /** Proof of the SMS check, so a guest is not asked for a second code. The server verifies it and its expiry. */
  phoneToken: string | null;
  email: string;
  saveAddress: boolean;
};

export function readCheckoutDraft(): CheckoutDraft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as CheckoutDraft | null;
    return d && typeof d === "object" && d.address ? d : null;
  } catch {
    return null;
  }
}

export function saveCheckoutDraft(draft: CheckoutDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Private mode or quota: keeping the draft is a convenience.
  }
}

export function clearCheckoutDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
