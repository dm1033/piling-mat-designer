import express, { type Express } from "express";
import type Stripe from "stripe";
import { z } from "zod";
import {
  getDesignBySessionId,
  getCpdRequestById,
  markCpdPaid,
  markDesignPaid,
} from "./db";
import { notifyOwner } from "./_core/notification";
import { getStripe, stripeConfigured } from "./stripe";
import { reconcileRefund } from "./review/refund";
import { LEGACY_TERMS_VERSION, LEGACY_PRICE_PENCE } from "../shared/terms";
import { PRODUCT, CPD_PRODUCT } from "./products";

export async function settle(session: Stripe.Checkout.Session) {
  const meta = session.metadata;
  if (meta?.purchase_type !== "cpd" && meta?.purchase_type !== "design") return;
  if (session.payment_status !== "paid") return; // wait for async_payment_succeeded
  const design = meta.purchase_type === "design";
  const product = design ? PRODUCT : CPD_PRODUCT;
  // A retry can concern a checkout created at the previous list price.
  // The order in our database chooses the price, never browser metadata.
  const row = design ? await getDesignBySessionId(session.id) : undefined;
  const price =
    row?.termsVersion === LEGACY_TERMS_VERSION
      ? LEGACY_PRICE_PENCE
      : product.priceGBP;
  const intent =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;
  const discount = session.total_details?.amount_discount ?? 0;
  if (
    session.mode !== "payment" ||
    session.status !== "complete" ||
    session.currency !== product.currency ||
    session.amount_subtotal !== price ||
    !session.amount_total ||
    session.amount_total < 0 ||
    discount < 0 ||
    session.amount_total + discount !== price ||
    !intent?.startsWith("pi_")
  ) {
    throw new Error("Unmatched payment");
  }
  if (!design) {
    const booking = await getCpdRequestById(Number(meta.cpd_request_id));
    if (!booking || booking.stripeSessionId !== session.id)
      throw new Error("Unmatched booking");
    if (await markCpdPaid(session.id, intent, session.amount_total)) {
      await notifyOwner({
        title: "CPD payment received",
        content: "Review booking #" + booking.id + " in the admin panel.",
      }).catch(() => false);
    }
    return;
  }
  const email = z
    .string()
    .email()
    .max(320)
    .parse(session.customer_details?.email || session.customer_email);
  if (
    !row ||
    String(row.id) !== meta.design_id ||
    row.certificateRef !== meta.certificate_ref ||
    String(row.userId) !== meta.user_id ||
    row.currency !== session.currency ||
    row.stripeSessionId !== session.id ||
    session.client_reference_id !== String(row.userId)
  )
    throw new Error("Unmatched order");
  if (row.paymentStatus !== "pending") {
    if (row.stripePaymentIntentId !== intent)
      throw new Error("Unmatched payment intent");
    return;
  }
  if (row.amountPence !== session.amount_subtotal)
    throw new Error("Unmatched amount");
  await markDesignPaid(row, intent, email, session.amount_total);
}

export function registerStripeWebhook(app: Express) {
  app.post(
    "/api/stripe/webhook",
    express.raw({ type: "application/json", limit: "1mb" }),
    async (req, res) => {
      if (!stripeConfigured()) return res.sendStatus(503);
      let event: Stripe.Event;
      try {
        event = getStripe().webhooks.constructEvent(
          req.body,
          req.get("stripe-signature") || "",
          process.env.STRIPE_WEBHOOK_SECRET!
        );
      } catch {
        return res.status(400).json({ error: "Invalid Stripe signature" });
      }
      const live = process.env.STRIPE_MODE === "live";
      if (event.livemode !== live) return res.sendStatus(400);
      try {
        if (
          event.type === "checkout.session.completed" ||
          event.type === "checkout.session.async_payment_succeeded"
        ) {
          if (event.data.object.livemode !== live) return res.sendStatus(400);
          await settle(event.data.object);
        }
        if (event.type === "refund.updated" || event.type === "refund.created")
          await reconcileRefund(event.data.object);
        res.json({ received: true });
      } catch {
        // Let Stripe retry after a database outage or a webhook racing the session link.
        console.error("[Stripe] Cannot reconcile event", event.id);
        res.status(500).json({ error: "Payment reconciliation pending" });
      }
    }
  );
}
