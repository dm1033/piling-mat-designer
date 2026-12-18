/**
 * Stripe webhook: verifies that a request is from Stripe, then hands the
 * event to processStripeEvent (server/assurance/payments.ts), which decides
 * what it may change. Payment never issues anything.
 */
import type { Express } from "express";
import express from "express";
import Stripe from "stripe";
import { notifyOwner } from "./_core/notification";
import { requireDb } from "./assurance/db";
import { processStripeEvent, type ProcessedEvent } from "./assurance/payments";

export function registerStripeWebhook(app: Express) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeSecretKey || !webhookSecret) {
    console.warn("[Stripe] STRIPE_SECRET_KEY not set, webhook disabled");
    return;
  }

  const stripe = new Stripe(stripeSecretKey, { apiVersion: "2025-04-30.basil" as any });

  app.post(
    "/api/stripe/webhook",
    express.raw({ type: "application/json" }),
    async (req, res) => {
      let event: Stripe.Event;

      try {
        if (webhookSecret) {
          const sig = req.headers["stripe-signature"] as string;
          event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
        } else {
          throw new Error("Webhook signing secret missing");
        }
      } catch (err: any) {
        console.error("[Stripe Webhook] Signature verification failed:", err.message);
        return res.status(400).json({ error: "Webhook signature verification failed" });
      }

      // Handle test events
      if (event.id.startsWith("evt_test_")) {
        console.log("[Stripe Webhook] Test event detected, returning verification response");
        return res.json({ verified: true });
      }

      console.log(`[Stripe Webhook] Received event: ${event.type} (${event.id})`);

      // Everything the event may change, and the ledger row that records it,
      // is one transaction in processStripeEvent. A failure here answers 500
      // so that Stripe delivers the event again; a repeat delivery of an
      // event already recorded changes nothing.
      let processed: ProcessedEvent;
      try {
        processed = await processStripeEvent(await requireDb(), event);
      } catch (err) {
        console.error("[Stripe Webhook] Error processing event:", err);
        return res.status(500).json({ error: "Webhook processing failed" });
      }

      console.log(`[Stripe Webhook] ${event.id}: ${processed.outcome} — ${processed.detail}`);
      if (processed.notify) await notifyOwner(processed.notify).catch(() => {});

      res.json({ received: true });
    }
  );
}
