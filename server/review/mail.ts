import { and, asc, eq, isNull, lt, or } from "drizzle-orm";
import { designs, reviewEvents, reviewMail } from "../../drizzle/schema";
import { sendReviewEmail } from "../email";
import { database } from "./store";

// Events and intended recipients are committed with the transition. A short
// claim prevents parallel webhook retries and admin clicks sending twice.
export async function deliverPending(designId: number) {
  const db = await database();
  const pending = await db
    .select()
    .from(reviewMail)
    .where(and(eq(reviewMail.designId, designId), isNull(reviewMail.sentAt)))
    .orderBy(asc(reviewMail.id));
  for (const task of pending) {
    const [claim] = await db
      .update(reviewMail)
      .set({ leaseUntil: new Date(Date.now() + 180_000) })
      .where(
        and(
          eq(reviewMail.id, task.id),
          isNull(reviewMail.sentAt),
          or(
            isNull(reviewMail.leaseUntil),
            lt(reviewMail.leaseUntil, new Date())
          )
        )
      );
    if (!claim.affectedRows) continue;
    let error: string | null = null;
    try {
      const [row] = await db
        .select()
        .from(designs)
        .where(eq(designs.id, designId));
      const [event] = await db
        .select()
        .from(reviewEvents)
        .where(
          and(
            eq(reviewEvents.designId, designId),
            eq(reviewEvents.version, task.version)
          )
        );
      if (
        !row ||
        !event ||
        row.sandbox !== (process.env.STRIPE_MODE === "test") ||
        !["test", "live"].includes(process.env.STRIPE_MODE || "")
      )
        throw new Error("Invalid mail event or environment");
      // Never send a stale question or receipt after a later decision.
      const obsolete =
        (task.kind === "question" && task.version !== row.reviewVersion) ||
        (task.kind === "received" &&
          ["ISSUED", "REJECTED_REFUNDED"].includes(row.reviewState));
      if (!obsolete)
        await sendReviewEmail(row, task.kind, task.version, event.note);
    } catch {
      error = "Delivery failed. Check SMTP and archive access before retrying.";
      console.warn("[Review mail] Delivery deferred", task.id);
    }
    const sentAt = error ? null : new Date();
    await db.transaction(async tx => {
      await tx
        .update(reviewMail)
        .set({ sentAt, lastError: error, leaseUntil: null })
        .where(eq(reviewMail.id, task.id));
      if (task.kind === "issued")
        await tx
          .update(designs)
          .set({
            packEmailStatus: error ? "failed" : "sent",
            packEmailError: error,
            packEmailedAt: sentAt,
          })
          .where(eq(designs.id, designId));
    });
  }
}
