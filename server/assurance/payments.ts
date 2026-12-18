/**
 * Stripe events: a durable ledger, and what each event is allowed to change.
 *
 * - Every verified event is recorded once in payment_events. The unique key
 *   on the Stripe event id makes a redelivered or replayed event a no-op.
 * - A checkout only marks a design paid if the session is bound to that
 *   design: same session, same design id and reference, same user, list price
 *   and currency as recorded when the design was created.
 * - Refunds and disputes reverse the paid state, which blocks issue and
 *   download until a person has looked at it.
 * - Payment never issues anything. It moves a design to "awaiting review".
 *
 * The ledger row and the change it describes are committed together.
 */
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { cpdRequests, designs, paymentEvents, users } from "../../drizzle/schema";
import { appendAudit } from "./audit";
import { isDuplicateKey, type Db, type Tx } from "./db";
import { utcNow } from "./hash";

export type PaymentOutcome = "applied" | "ignored" | "mismatch" | "duplicate";

export interface ProcessedEvent {
  outcome: PaymentOutcome;
  detail: string;
  /** Something the owner should be told, sent by the caller after commit */
  notify?: { title: string; content: string };
}

/** Payment states after which a design is no longer treated as paid. */
export const REVERSED_PAYMENT_STATES = ["refunded", "part_refunded", "disputed", "dispute_lost"] as const;

interface Row {
  type: string;
  stripeSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  designId?: number | null;
  amount?: number | null;
  currency?: string | null;
}

type Handled = ProcessedEvent & { row: Row };

const idOf = (v: unknown): string | null =>
  typeof v === "string" ? v : v && typeof v === "object" && typeof (v as { id?: unknown }).id === "string" ? (v as { id: string }).id : null;

class DuplicateEvent extends Error {}

export async function processStripeEvent(db: Db, event: Stripe.Event): Promise<ProcessedEvent> {
  try {
    return await db.transaction(async tx => {
      const [seen] = await tx.select({ id: paymentEvents.id }).from(paymentEvents).where(eq(paymentEvents.stripeEventId, event.id));
      if (seen) return { outcome: "duplicate", detail: "event already recorded" } satisfies ProcessedEvent;

      const handled = await handle(tx, event);

      try {
        await tx.insert(paymentEvents).values({
          stripeEventId: event.id,
          type: event.type,
          stripeSessionId: handled.row.stripeSessionId ?? null,
          stripePaymentIntentId: handled.row.stripePaymentIntentId ?? null,
          designId: handled.row.designId ?? null,
          amount: handled.row.amount ?? null,
          currency: handled.row.currency ?? null,
          outcome: handled.outcome,
          detail: handled.detail,
          receivedAt: utcNow(),
        });
      } catch (err) {
        // The same event arrived twice at once and the other delivery won.
        // Throwing rolls back everything this delivery did.
        if (isDuplicateKey(err)) throw new DuplicateEvent();
        throw err;
      }
      return { outcome: handled.outcome, detail: handled.detail, notify: handled.notify };
    });
  } catch (err) {
    if (err instanceof DuplicateEvent) return { outcome: "duplicate", detail: "event already recorded" };
    throw err;
  }
}

async function handle(tx: Tx, event: Stripe.Event): Promise<Handled> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return checkoutPaid(tx, event.data.object as Stripe.Checkout.Session, event.id);
    case "charge.refunded":
      return refunded(tx, event.data.object as Stripe.Charge, event.id);
    case "charge.dispute.created":
      return disputeOpened(tx, event.data.object as Stripe.Dispute, event.id);
    case "charge.dispute.closed":
      return disputeClosed(tx, event.data.object as Stripe.Dispute, event.id);
    default:
      return { outcome: "ignored", detail: "event type not acted on", row: { type: event.type } };
  }
}

async function checkoutPaid(tx: Tx, session: Stripe.Checkout.Session, eventId: string): Promise<Handled> {
  const paymentIntentId = idOf(session.payment_intent);
  const row: Row = {
    type: "checkout",
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
    amount: session.amount_total ?? null,
    currency: session.currency ?? null,
  };

  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    return { outcome: "ignored", detail: `payment_status is ${session.payment_status}`, row };
  }
  const purchaseType = session.metadata?.purchase_type;
  if (purchaseType === "cpd") return cpdPaid(tx, session, row);
  if (purchaseType !== "design") return { outcome: "ignored", detail: "not a purchase this application sells", row };

  const [design] = await tx.select().from(designs).where(eq(designs.stripeSessionId, session.id)).for("update");
  if (!design) {
    return mismatch(tx, row, null, ["no design is recorded against this checkout session"], eventId);
  }
  row.designId = design.id;

  const problems: string[] = [];
  if (session.mode !== "payment") problems.push(`mode is ${session.mode}`);
  if (session.metadata?.design_id !== String(design.id)) problems.push("design id in the session does not match");
  if (session.metadata?.certificate_ref !== design.certificateRef) problems.push("reference in the session does not match");
  if (session.metadata?.user_id !== String(design.userId)) problems.push("user in the session does not match");
  if ((session.currency ?? "").toLowerCase() !== design.currency.toLowerCase()) problems.push(`currency is ${session.currency}, expected ${design.currency}`);
  if (session.amount_subtotal !== design.amountPence) problems.push(`price is ${session.amount_subtotal}, expected ${design.amountPence}`);
  // A promotion code can reduce the total, never raise it.
  const total = session.amount_total;
  if (typeof total !== "number" || total < 0 || total > design.amountPence) problems.push(`total charged is ${total}`);
  if (session.payment_status === "no_payment_required" && total !== 0) problems.push("no payment required but the total is not zero");
  if (problems.length) return mismatch(tx, row, design.id, problems, eventId);

  if (design.paymentStatus !== "pending") {
    return { outcome: "ignored", detail: `design payment is already ${design.paymentStatus}`, row };
  }

  const customerEmail = session.customer_details?.email || session.customer_email || null;
  await tx
    .update(designs)
    .set({
      paymentStatus: "completed",
      stripePaymentIntentId: paymentIntentId ?? `session_${session.id}`,
      ...(customerEmail ? { customerEmail } : {}),
    })
    .where(eq(designs.id, design.id));

  const customerId = idOf(session.customer);
  if (customerId) await tx.update(users).set({ stripeCustomerId: customerId }).where(eq(users.id, design.userId));

  await appendAudit(tx, {
    actorUserId: null,
    actorLabel: "stripe",
    action: "payment.applied",
    designId: design.id,
    decision: "paid",
    detail: { eventId, sessionId: session.id, paymentIntentId, amountTotal: total, currency: session.currency },
  });

  return {
    outcome: "applied",
    detail: "design marked paid; awaiting engineering review",
    row,
    notify: {
      title: "Paid design awaiting engineering review",
      content: `${design.certificateRef} has been paid for (session ${session.id}). Nothing has been issued. It needs a designer, a checker and an approver.`,
    },
  };
}

async function mismatch(tx: Tx, row: Row, designId: number | null, problems: string[], eventId: string): Promise<Handled> {
  await appendAudit(tx, {
    actorUserId: null,
    actorLabel: "stripe",
    action: "payment.mismatch",
    designId,
    decision: "not_applied",
    detail: { eventId, sessionId: row.stripeSessionId ?? null, problems },
  });
  return {
    outcome: "mismatch",
    detail: problems.join("; "),
    row,
    notify: {
      title: "Stripe payment did not match a design — not applied",
      content: `Session ${row.stripeSessionId}: ${problems.join("; ")}. No design was marked paid. Check this payment in Stripe.`,
    },
  };
}

async function cpdPaid(tx: Tx, session: Stripe.Checkout.Session, row: Row): Promise<Handled> {
  const [cpd] = await tx.select().from(cpdRequests).where(eq(cpdRequests.stripeSessionId, session.id)).for("update");
  if (!cpd) return { outcome: "mismatch", detail: "no CPD request is recorded against this checkout session", row };
  if ((session.currency ?? "").toLowerCase() !== cpd.currency.toLowerCase() || session.amount_subtotal !== cpd.amountPence) {
    return {
      outcome: "mismatch",
      detail: `price ${session.amount_subtotal} ${session.currency}, expected ${cpd.amountPence} ${cpd.currency}`,
      row,
      notify: { title: "Stripe CPD payment did not match — not applied", content: `Session ${session.id}. Check this payment in Stripe.` },
    };
  }
  if (cpd.paymentStatus !== "pending") return { outcome: "ignored", detail: `CPD payment is already ${cpd.paymentStatus}`, row };

  await tx
    .update(cpdRequests)
    .set({ paymentStatus: "completed", stripePaymentIntentId: row.stripePaymentIntentId ?? `session_${session.id}` })
    .where(eq(cpdRequests.id, cpd.id));
  return {
    outcome: "applied",
    detail: "CPD request marked paid",
    row,
    notify: {
      title: `CPD Payment Received — ${cpd.companyName}`,
      content: `${cpd.contactName} (${cpd.email}) from ${cpd.companyName} has paid for a BRE470 CPD presentation.\n\nSession: ${session.id}\n\nPlease review and schedule the presentation in the admin panel.`,
    },
  };
}

async function reverse(
  tx: Tx,
  eventId: string,
  row: Row,
  to: (typeof REVERSED_PAYMENT_STATES)[number],
  what: string,
): Promise<Handled> {
  const pi = row.stripePaymentIntentId;
  if (!pi) return { outcome: "ignored", detail: "no payment intent on the event", row };

  const [design] = await tx.select().from(designs).where(eq(designs.stripePaymentIntentId, pi)).for("update");
  if (design) {
    row.designId = design.id;
    await tx.update(designs).set({ paymentStatus: to }).where(eq(designs.id, design.id));
    await appendAudit(tx, {
      actorUserId: null,
      actorLabel: "stripe",
      action: `payment.${to}`,
      designId: design.id,
      decision: to,
      detail: { eventId, paymentIntentId: pi, previousStatus: design.paymentStatus, amount: row.amount ?? null },
    });
    return {
      outcome: "applied",
      detail: `design payment ${to}`,
      row,
      notify: {
        title: `${what} on a design — ${design.certificateRef}`,
        content: `${what} for ${design.certificateRef} (payment ${pi}). The design is no longer treated as paid; issue and download are blocked. If a document was issued for it, decide whether it must be withdrawn.`,
      },
    };
  }

  const [cpd] = await tx.select().from(cpdRequests).where(eq(cpdRequests.stripePaymentIntentId, pi)).for("update");
  if (cpd) {
    await tx.update(cpdRequests).set({ paymentStatus: to }).where(eq(cpdRequests.id, cpd.id));
    return { outcome: "applied", detail: `CPD payment ${to}`, row, notify: { title: `${what} on a CPD booking — ${cpd.companyName}`, content: `Payment ${pi}.` } };
  }
  return { outcome: "ignored", detail: "no record for this payment intent", row };
}

function refunded(tx: Tx, charge: Stripe.Charge, eventId: string): Promise<Handled> {
  const row: Row = { type: "refund", stripePaymentIntentId: idOf(charge.payment_intent), amount: charge.amount_refunded ?? null, currency: charge.currency ?? null };
  return reverse(tx, eventId, row, charge.refunded ? "refunded" : "part_refunded", charge.refunded ? "Refund" : "Partial refund");
}

function disputeOpened(tx: Tx, dispute: Stripe.Dispute, eventId: string): Promise<Handled> {
  const row: Row = { type: "dispute", stripePaymentIntentId: idOf(dispute.payment_intent), amount: dispute.amount ?? null, currency: dispute.currency ?? null };
  return reverse(tx, eventId, row, "disputed", "Dispute opened");
}

async function disputeClosed(tx: Tx, dispute: Stripe.Dispute, eventId: string): Promise<Handled> {
  const pi = idOf(dispute.payment_intent);
  const row: Row = { type: "dispute", stripePaymentIntentId: pi, amount: dispute.amount ?? null, currency: dispute.currency ?? null };
  if (dispute.status !== "won") return reverse(tx, eventId, row, "dispute_lost", `Dispute closed (${dispute.status})`);
  if (!pi) return { outcome: "ignored", detail: "no payment intent on the event", row };

  const [design] = await tx.select().from(designs).where(eq(designs.stripePaymentIntentId, pi)).for("update");
  if (!design) return { outcome: "ignored", detail: "no record for this payment intent", row };
  row.designId = design.id;
  // Restores the paid state only from "disputed". A refund made meanwhile stands.
  if (design.paymentStatus !== "disputed") return { outcome: "ignored", detail: `dispute won but design payment is ${design.paymentStatus}`, row };

  await tx.update(designs).set({ paymentStatus: "completed" }).where(eq(designs.id, design.id));
  await appendAudit(tx, {
    actorUserId: null,
    actorLabel: "stripe",
    action: "payment.dispute_won",
    designId: design.id,
    decision: "paid",
    detail: { eventId, paymentIntentId: pi },
  });
  return { outcome: "applied", detail: "dispute won; design payment restored", row, notify: { title: `Dispute won — ${design.certificateRef}`, content: `Payment ${pi} restored.` } };
}
