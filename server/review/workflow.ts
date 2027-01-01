import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  designs,
  issuedDocuments,
  reviewEvents,
  type Design,
  type User,
} from "../../drizzle/schema";
import { generateDesignPackPdf } from "../pdf";
import { getStripe } from "../stripe";
import {
  approvalHash,
  assertReviewed,
  assertSnapshot,
  assertCurrentCalculation,
  sha256,
} from "./integrity";
import { deliverPending } from "./mail";
import { conflict, database, locked, record } from "./store";
import { canTransition } from "../../shared/review";
import { packSchema, recordReview } from "./project-record";
import { requestRefund } from "./refund";

const note = z.string().trim().min(1).max(3000);
const target = {
  designId: z.number().int().positive(),
  version: z.number().int().nonnegative(),
};
export const reviewerAction = z.discriminatedUnion("action", [
  z.object({ ...target, action: z.literal("begin") }),
  z.object({ ...target, action: z.literal("query"), note }),
  z.object({
    ...target,
    action: z.literal("approve"),
    pack: packSchema.optional(),
    note,
    revision: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,23}$/),
    confirmed: z.literal(true),
  }),
  z.object({
    ...target,
    action: z.literal("issue"),
    confirmed: z.literal(true),
  }),
  z.object({
    ...target,
    action: z.literal("reject"),
    note,
    confirmed: z.literal(true),
  }),
  z.object({ ...target, action: z.literal("retryRefund") }),
  z.object({ ...target, action: z.literal("retryMail") }),
]);
export const lookup = z.object({
  reference: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .transform(s => s.toUpperCase()),
  email: z
    .string()
    .trim()
    .email()
    .max(320)
    .transform(s => s.toLowerCase()),
});
export const replyInput = lookup.extend({ version: target.version, note });
type Lookup = z.infer<typeof lookup>;

function owner(actor: User) {
  if (
    actor.role !== "admin" ||
    !process.env.OWNER_OPEN_ID ||
    actor.openId !== process.env.OWNER_OPEN_ID
  )
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only the designated reviewer can act.",
    });
}

function reviewerName() {
  const name = process.env.REVIEWER_NAME?.trim();
  if (
    !name ||
    name.length > 128 ||
    /[\r\n]/.test(name) ||
    (process.env.STRIPE_MODE === "live" && name !== "David Miller")
  )
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Set the named reviewer before recording a decision.",
    });
  return name;
}

export async function act(actor: User, input: z.infer<typeof reviewerAction>) {
  owner(actor);
  if (!["test", "live"].includes(process.env.STRIPE_MODE || "")) conflict();
  if (input.action === "retryMail") {
    await deliverPending(input.designId);
    return;
  }
  const row = await locked(input.designId, async (tx, current) => {
    if (
      current.reviewVersion !== input.version ||
      current.sandbox !== (process.env.STRIPE_MODE === "test")
    )
      conflict();
    if (input.action === "retryRefund") {
      if (current.paymentStatus !== "refund_pending" || !current.refundReason)
        conflict();
      return current;
    }
    if (
      current.paymentStatus !== "completed" ||
      !current.stripePaymentIntentId ||
      !current.customerEmail
    )
      conflict();
    const by = { actorId: actor.id, action: input.action };
    if (input.action === "reject") {
      if (
        !current.snapshotHash ||
        !canTransition(current.reviewState, "REJECTED_REFUNDED")
      )
        conflict();
      return record(tx, current, {
        ...by,
        to: current.reviewState,
        note: input.note,
        fields: { paymentStatus: "refund_pending", refundReason: input.note },
      });
    }
    assertSnapshot(current);
    assertCurrentCalculation(current);
    if (
      current.startChoice === "consumer_later" &&
      (!current.reviewNotBefore ||
        current.reviewNotBefore.getTime() > Date.now())
    ) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "The consumer cancellation period has not ended.",
      });
    }
    switch (input.action) {
      case "begin":
        if (current.reviewState !== "PAID_AWAITING_REVIEW") conflict();
        return record(tx, current, { ...by, to: "UNDER_REVIEW" });
      case "query":
        if (current.reviewState !== "UNDER_REVIEW") conflict();
        return record(tx, current, {
          ...by,
          to: "QUERIED",
          note: input.note,
          mail: ["question"],
        });
      case "approve": {
        if (current.reviewState !== "UNDER_REVIEW") conflict();
        const fields = {
          reviewerId: actor.id,
          reviewerName: reviewerName(),
          reviewedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
          revision: input.revision,
          reviewNotes: recordReview(
            current.termsVersion,
            input.note,
            input.pack
          ),
        };
        return record(tx, current, {
          ...by,
          to: "APPROVED",
          note: input.note,
          fields: {
            ...fields,
            approvalHash: approvalHash({ ...current, ...fields }),
          },
        });
      }
      case "issue": {
        if (
          current.reviewState !== "APPROVED" ||
          current.reviewerId !== actor.id ||
          current.reviewerName !== reviewerName()
        )
          conflict();
        assertReviewed(current);
        // Check the provider again in case a refund or dispute preceded its webhook.
        const payment = await getStripe().paymentIntents.retrieve(
          current.stripePaymentIntentId,
          { expand: ["latest_charge"] }
        );
        const charge = payment.latest_charge;
        if (
          payment.id !== current.stripePaymentIntentId ||
          payment.livemode === current.sandbox ||
          payment.status !== "succeeded" ||
          payment.currency !== current.currency ||
          payment.amount_received !== current.amountPence ||
          !charge ||
          typeof charge === "string" ||
          !charge.paid ||
          charge.disputed ||
          charge.refunded ||
          charge.amount_refunded !== 0
        )
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message:
              "Verify the payment, refund and dispute status in Stripe before issue.",
          });
        // No other transaction sees ISSUED unless the render AND archive insert succeed.
        const issued = await record(tx, current, {
          ...by,
          to: "ISSUED",
          mail: ["issued"],
          fields: {
            certificateIssued: true,
            certificateIssuedAt: new Date(),
            packEmailStatus: "pending",
          },
        });
        const bytes = await generateDesignPackPdf(issued);
        await tx
          .insert(issuedDocuments)
          .values({ designId: issued.id, bytes, sha256: sha256(bytes) });
        return issued;
      }
    }
  });
  if (row.paymentStatus === "refund_pending") await requestRefund(row);
  else await deliverPending(row.id);
}

function matches(row: Design, input: Lookup) {
  return (
    !!row.snapshotHash &&
    row.certificateRef === input.reference &&
    row.customerEmail?.trim().toLowerCase() === input.email
  );
}
async function find(input: Lookup) {
  const db = await database();
  const [row] = await db
    .select()
    .from(designs)
    .where(eq(designs.certificateRef, input.reference))
    .limit(1);
  if (!row || !matches(row, input) || row.reviewState === "DRAFT")
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Check the reference and checkout email, then try again.",
    });
  return row;
}
export async function customerStatus(input: Lookup) {
  const row = await find(input);
  const db = await database();
  const [event] = await db
    .select({ note: reviewEvents.note })
    .from(reviewEvents)
    .where(
      and(
        eq(reviewEvents.designId, row.id),
        eq(reviewEvents.version, row.reviewVersion)
      )
    )
    .limit(1);
  return {
    reference: row.certificateRef,
    state: row.reviewState,
    payment: row.paymentStatus,
    version: row.reviewVersion,
    question:
      row.reviewState === "QUERIED" && row.paymentStatus === "completed"
        ? event?.note
        : null,
    reason: row.reviewState === "REJECTED_REFUNDED" ? row.refundReason : null,
    revision: row.reviewState === "ISSUED" ? row.revision : null,
    delivery: row.reviewState === "ISSUED" ? row.packEmailStatus : null,
    sandbox: row.sandbox,
    reviewNotBefore: row.reviewNotBefore,
  };
}
export async function reply(input: z.infer<typeof replyInput>) {
  const { id } = await find(input);
  await locked(id, async (tx, row) => {
    if (
      !matches(row, input) ||
      row.reviewVersion !== input.version ||
      row.reviewState !== "QUERIED" ||
      row.paymentStatus !== "completed"
    )
      conflict();
    await record(tx, row, {
      to: "UNDER_REVIEW",
      action: "reply",
      note: input.note,
      mail: ["reply"],
    });
  });
  await deliverPending(id);
  return customerStatus(input);
}
