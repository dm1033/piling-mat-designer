import Stripe from "stripe";
import { TRPCError } from "@trpc/server";

// Disabled unless the operator explicitly selects a mode and supplies its matching credentials.
export function paymentsConfigured() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  return (
    process.env.STRIPE_MODE === "test" &&
    /^(sk|rk)_test_/.test(key) &&
    !!process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
  );
}

export function getStripe() {
  if (!paymentsConfigured()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Checkout is currently unavailable.",
    });
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    maxNetworkRetries: 2,
    timeout: 12000,
  });
}
