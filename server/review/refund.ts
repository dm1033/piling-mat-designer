import { TRPCError } from "@trpc/server";
import type Stripe from "stripe";
import type { Design } from "../../drizzle/schema";
import { conflict, locked, record } from "./store";
import { deliverPending } from "./mail";
import { getStripe } from "../stripe";

export async function reconcileRefund(refund: Stripe.Refund) {
  const reference = refund.metadata?.review_reference;
  if (!reference) return; // refund for a different product
  const id = Number(refund.metadata?.review_id);
  const intent =
    typeof refund.payment_intent === "string"
      ? refund.payment_intent
      : refund.payment_intent?.id;
  await locked(id, async (tx, row) => {
    if (
      row.certificateRef !== reference ||
      row.stripePaymentIntentId !== intent ||
      row.amountPence !== refund.amount ||
      row.currency !== refund.currency ||
      !row.refundReason ||
      row.sandbox !== (process.env.STRIPE_MODE === "test") ||
      (row.refundId && row.refundId !== refund.id)
    )
      conflict();
    if (row.reviewState === "REJECTED_REFUNDED" && row.refundId === refund.id)
      return;
    if (row.paymentStatus !== "refund_pending") conflict();
    if (refund.status === "succeeded") {
      await record(tx, row, {
        action: "refunded",
        to: "REJECTED_REFUNDED",
        note: row.refundReason,
        fields: { paymentStatus: "refunded", refundId: refund.id },
        mail: ["refunded"],
      });
    } else if (
      !row.refundId ||
      refund.status === "failed" ||
      refund.status === "canceled"
    ) {
      // Never describe a pending/failed API request as a successful refund.
      await record(tx, row, {
        action: "refund_" + refund.status,
        to: row.reviewState,
        fields: { refundId: refund.id },
      });
    }
  });
  await deliverPending(id);
}

export async function requestRefund(row: Design) {
  if (
    !row.stripePaymentIntentId ||
    !row.refundReason ||
    row.paymentStatus !== "refund_pending"
  )
    conflict();
  try {
    const stripe = getStripe();
    const refund = row.refundId
      ? await stripe.refunds.retrieve(row.refundId)
      : await stripe.refunds.create(
          {
            payment_intent: row.stripePaymentIntentId,
            amount: row.amountPence,
            metadata: {
              review_id: String(row.id),
              review_reference: row.certificateRef,
            },
          },
          { idempotencyKey: "reject-" + row.certificateRef }
        );
    await reconcileRefund(refund);
    if (refund.status === "failed" || refund.status === "canceled")
      throw new Error("Refund failed");
  } catch {
    throw new TRPCError({
      code: "BAD_GATEWAY",
      message:
        "Refund not confirmed. Issue is locked. Check Stripe before retrying.",
    });
  }
}
