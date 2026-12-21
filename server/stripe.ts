import Stripe from "stripe";
import { TRPCError } from "@trpc/server";

// Inbound reconciliation and refunds must keep working when sales are paused.
export function stripeConfigured() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  return (
    ((process.env.STRIPE_MODE === "test" && /^(sk|rk)_test_/.test(key)) ||
      (process.env.STRIPE_MODE === "live" && /^(sk|rk)_live_/.test(key))) &&
    !!process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
  );
}

export function paymentsConfigured() {
  return (
    stripeConfigured() &&
    (process.env.STRIPE_MODE === "test" ||
      (process.env.LIVE_CHECKOUT_ENABLED === "1" &&
        !!process.env.OWNER_OPEN_ID &&
        process.env.REVIEWER_NAME === "David Miller" &&
        !!process.env.OWNER_EMAIL &&
        !!process.env.SMTP_HOST &&
        !!process.env.SMTP_USER &&
        !!process.env.SMTP_PASS))
  );
}

export function getStripe(
  purpose: "checkout" | "reconciliation" = "reconciliation"
) {
  if (!(purpose === "checkout" ? paymentsConfigured() : stripeConfigured())) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Payment service is currently unavailable.",
    });
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    maxNetworkRetries: 2,
    timeout: 12000,
  });
}
