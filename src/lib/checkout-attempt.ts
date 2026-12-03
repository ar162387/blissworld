import type { CartLine, totals } from "./commerce";

const key = "marvdeluxe.stripe.checkout";
export type CheckoutAttempt = {
  requestId: string;
  created: number;
  cart: CartLine[];
  total: number;
  country?: string;
  summary?: ReturnType<typeof totals>;
};
let inMemory: CheckoutAttempt | null = null;

export function checkoutAttempt(): CheckoutAttempt | null {
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) return JSON.parse(saved) as CheckoutAttempt;
  } catch {}
  return inMemory;
}

export function saveCheckoutAttempt(attempt: CheckoutAttempt | null) {
  inMemory = attempt;
  try {
    if (attempt) sessionStorage.setItem(key, JSON.stringify(attempt));
    else sessionStorage.removeItem(key);
  } catch {}
}
