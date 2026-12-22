import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  designs,
  reviewEvents,
  reviewMail,
  type Design,
  type MailKind,
} from "../../drizzle/schema";
import { canTransition, type ReviewState } from "../../shared/review";
import { getDb } from "../db";

export async function database() {
  const db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Review service unavailable",
    });
  return db;
}

type Database = Awaited<ReturnType<typeof database>>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function conflict(): never {
  throw new TRPCError({
    code: "CONFLICT",
    message:
      "The order changed or this action is unavailable. Refresh and check the latest status.",
  });
}

export async function locked<T>(
  id: number,
  action: (tx: Tx, row: Design) => Promise<T>
) {
  const db = await database();
  return db.transaction(async tx => {
    const [row] = await tx
      .select()
      .from(designs)
      .where(eq(designs.id, id))
      .for("update");
    if (!row)
      throw new TRPCError({ code: "NOT_FOUND", message: "Design unavailable" });
    return action(tx, row);
  });
}

export async function record(
  tx: Tx,
  row: Design,
  change: {
    to: ReviewState;
    action: string;
    actorId?: number;
    note?: string;
    mail?: MailKind[];
    fields?: Partial<Design>;
  }
) {
  if (change.to === row.reviewState) {
    // A refund request locks the current stage until Stripe confirms it.
    if (change.action !== "reject" && !change.action.startsWith("refund_"))
      conflict();
    if (!canTransition(row.reviewState, "REJECTED_REFUNDED")) conflict();
  } else if (!canTransition(row.reviewState, change.to)) conflict();
  const version = row.reviewVersion + 1;
  const patch = {
    ...change.fields,
    reviewState: change.to,
    reviewVersion: version,
  };
  const [updated] = await tx
    .update(designs)
    .set(patch)
    .where(
      and(eq(designs.id, row.id), eq(designs.reviewVersion, row.reviewVersion))
    );
  if (updated.affectedRows !== 1) conflict();
  await tx.insert(reviewEvents).values({
    designId: row.id,
    version,
    state: change.to,
    action: change.action,
    actorId: change.actorId,
    note: change.note,
  });
  if (change.mail?.length) {
    await tx
      .insert(reviewMail)
      .values(change.mail.map(kind => ({ designId: row.id, version, kind })));
  }
  return { ...row, ...patch };
}
