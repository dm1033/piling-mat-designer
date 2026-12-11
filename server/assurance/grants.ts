/**
 * Engineering grants: the record that a named person may sign as designer,
 * checker or approver, up to a stated check category, on a stated basis.
 *
 * Recording a grant needs an admin, and an admin cannot record one for
 * themselves. Holding the admin role confers no engineering sign-off.
 */
import { TRPCError } from "@trpc/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { engineerGrants, users, type EngineerGrant, type EngineeringRole } from "../../drizzle/schema";
import { appendAudit } from "./audit";
import { affectedRows, type Db, type Tx } from "./db";
import { utcNow } from "./hash";
import { CHECK_CATEGORIES, type CheckCategory } from "./independence";

export interface Actor {
  id: number;
  name: string | null;
  role: string;
}

export const actorLabel = (a: Actor) => (a.name?.trim() ? a.name.trim() : `user ${a.id}`);

export async function liveGrant(db: Db | Tx, userId: number, role: EngineeringRole): Promise<EngineerGrant | undefined> {
  const rows = await db
    .select()
    .from(engineerGrants)
    .where(and(eq(engineerGrants.userId, userId), eq(engineerGrants.role, role), isNull(engineerGrants.revokedAt)))
    .orderBy(desc(engineerGrants.id))
    .limit(1);
  return rows[0];
}

export async function listGrants(db: Db | Tx, userId?: number): Promise<EngineerGrant[]> {
  const q = db.select().from(engineerGrants);
  return userId === undefined
    ? q.orderBy(desc(engineerGrants.id))
    : q.where(eq(engineerGrants.userId, userId)).orderBy(desc(engineerGrants.id));
}

export async function grantEngineeringRole(
  db: Db,
  actor: Actor,
  input: { userId: number; role: EngineeringRole; maxCategory: number; competenceBasis: string; organisation: string },
): Promise<EngineerGrant> {
  if (actor.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only an admin can record a grant." });
  if (actor.id === input.userId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "A grant cannot be recorded by the person it is for." });
  }
  if (!CHECK_CATEGORIES.includes(input.maxCategory as CheckCategory)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Check category must be 0, 1, 2 or 3." });
  }
  const competenceBasis = input.competenceBasis.trim();
  const organisation = input.organisation.trim();
  if (competenceBasis.length < 10) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "State the qualifications and experience this grant relies on." });
  }
  if (!organisation) throw new TRPCError({ code: "BAD_REQUEST", message: "State the person's organisation." });

  return db.transaction(async tx => {
    // Locking the user row makes two simultaneous grants to one person queue.
    const [user] = await tx.select().from(users).where(eq(users.id, input.userId)).for("update");
    if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "No such user." });
    if (await liveGrant(tx, input.userId, input.role)) {
      throw new TRPCError({ code: "CONFLICT", message: `This person already holds a ${input.role} grant. Revoke it first.` });
    }

    const inserted = await tx.insert(engineerGrants).values({
      userId: input.userId,
      role: input.role,
      maxCategory: input.maxCategory,
      competenceBasis,
      organisation,
      grantedByUserId: actor.id,
      grantedAt: utcNow(),
    });
    const id = Number((inserted as unknown as [{ insertId: number }])[0].insertId);
    await appendAudit(tx, {
      actorUserId: actor.id,
      actorLabel: actorLabel(actor),
      action: "grant.recorded",
      decision: input.role,
      detail: { grantId: id, userId: input.userId, userName: user.name, maxCategory: input.maxCategory, competenceBasis, organisation },
    });
    const [row] = await tx.select().from(engineerGrants).where(eq(engineerGrants.id, id));
    return row;
  });
}

export async function revokeEngineeringGrant(db: Db, actor: Actor, input: { grantId: number; reason: string }): Promise<void> {
  if (actor.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only an admin can revoke a grant." });
  const reason = input.reason.trim();
  if (!reason) throw new TRPCError({ code: "BAD_REQUEST", message: "State why the grant is being revoked." });

  await db.transaction(async tx => {
    // Conditional update: a grant is revoked once, and the first revocation stands.
    const result = await tx
      .update(engineerGrants)
      .set({ revokedAt: utcNow(), revokedByUserId: actor.id, revokeReason: reason })
      .where(and(eq(engineerGrants.id, input.grantId), isNull(engineerGrants.revokedAt)));
    if (affectedRows(result) !== 1) {
      throw new TRPCError({ code: "CONFLICT", message: "No live grant with that id." });
    }
    await appendAudit(tx, {
      actorUserId: actor.id,
      actorLabel: actorLabel(actor),
      action: "grant.revoked",
      detail: { grantId: input.grantId, reason },
    });
  });
}
