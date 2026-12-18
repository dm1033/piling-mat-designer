/**
 * API for engineering sign-off. Every procedure needs a signed-in user; what
 * that user may do is decided by their grants, not by their site role, except
 * for the two things an admin does: record and revoke grants, and read the
 * audit and legacy reports.
 */
import { TRPCError } from "@trpc/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { auditEvents, designs, ENGINEERING_ROLES, users } from "../../drizzle/schema";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { generateDesignPackPdf } from "../pdf";
import { verifyAuditChain } from "./audit";
import { requireDb, type Db } from "./db";
import { grantEngineeringRole, listGrants, revokeEngineeringGrant, type Actor } from "./grants";
import { HASH_PATTERN } from "./hash";
import { issueRevision, type Renderer } from "./issuance";
import { listLegacyCertificates } from "./legacy";
import { createRevision, getRevisions, signRevision } from "./revisions";

const hash = z.string().regex(HASH_PATTERN, "Expected a SHA-256 hash");

async function liveGrantsOf(db: Db, userId: number) {
  return (await listGrants(db, userId)).filter(g => !g.revokedAt);
}

/** Engineers with a live grant, and admins, may read the engineering records. */
async function assertMayReadEngineering(db: Db, actor: Actor): Promise<void> {
  if (actor.role === "admin") return;
  if ((await liveGrantsOf(db, actor.id)).length === 0) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Engineering records are available to people with an engineering grant." });
  }
}

const renderPack: Renderer = material =>
  generateDesignPackPdf({
    design: material.design,
    revisionNo: material.revision.revisionNo,
    inputs: material.inputs,
    result: material.result,
    inputHash: material.revision.inputHash,
    resultHash: material.revision.resultHash,
    engineVersion: material.revision.engineVersion,
    signoffs: material.signoffs,
    issuedAt: new Date().toISOString(),
  });

export const engineeringRouter = router({
  /** The caller's own live grants. Empty for most users, including admins. */
  myGrants: protectedProcedure.query(async ({ ctx }) => liveGrantsOf(await requireDb(), ctx.user.id)),

  /** Paid designs and where each stands in review. */
  queue: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    await assertMayReadEngineering(db, ctx.user);
    const rows = await db.select().from(designs).where(eq(designs.paymentStatus, "completed")).orderBy(desc(designs.id));
    return Promise.all(
      rows.map(async d => {
        const revisions = await getRevisions(db, d.id);
        const current = revisions.find(r => r.isCurrent);
        return {
          designId: d.id,
          certificateRef: d.certificateRef,
          projectName: d.projectName,
          legacyUnverified: d.certificateIssued,
          currentRevisionNo: d.currentRevisionNo,
          reviewState: current?.reviewState ?? ("no_revision" as const),
        };
      }),
    );
  }),

  /** Every revision of a design with its content, hashes and sign-offs. */
  revisions: protectedProcedure.input(z.object({ designId: z.number().int() })).query(async ({ ctx, input }) => {
    const db = await requireDb();
    await assertMayReadEngineering(db, ctx.user);
    return getRevisions(db, input.designId);
  }),

  createRevision: protectedProcedure
    .input(z.object({ designId: z.number().int(), calculationInputs: z.unknown(), reason: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) =>
      createRevision(await requireDb(), ctx.user, {
        designId: input.designId,
        rawInputs: input.calculationInputs,
        reason: input.reason,
        requireDesignerGrant: true,
      }),
    ),

  sign: protectedProcedure
    .input(
      z.object({
        designId: z.number().int(),
        revisionNo: z.number().int().min(1),
        role: z.enum(ENGINEERING_ROLES),
        decision: z.enum(["accepted", "rejected"]),
        checkCategory: z.number().int().min(0).max(3),
        inputHash: hash,
        resultHash: hash,
        comment: z.string().max(4000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => signRevision(await requireDb(), ctx.user, input)),

  /** Held: issueRevision() calls the release interlock before anything else. */
  issue: protectedProcedure
    .input(z.object({ designId: z.number().int() }))
    .mutation(async ({ ctx, input }) => issueRevision(await requireDb(), ctx.user, input, renderPack)),

  grants: router({
    list: adminProcedure.query(async () => {
      const db = await requireDb();
      const grants = await listGrants(db);
      const ids = Array.from(new Set(grants.map(g => g.userId)));
      const people = ids.length ? await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, ids)) : [];
      return grants.map(g => ({ ...g, user: people.find(p => p.id === g.userId) ?? null }));
    }),
    record: adminProcedure
      .input(
        z.object({
          userId: z.number().int(),
          role: z.enum(ENGINEERING_ROLES),
          maxCategory: z.number().int().min(0).max(3),
          competenceBasis: z.string().min(10).max(4000),
          organisation: z.string().min(1).max(256),
        }),
      )
      .mutation(async ({ ctx, input }) => grantEngineeringRole(await requireDb(), ctx.user, input)),
    revoke: adminProcedure
      .input(z.object({ grantId: z.number().int(), reason: z.string().min(1).max(2000) }))
      .mutation(async ({ ctx, input }) => {
        await revokeEngineeringGrant(await requireDb(), ctx.user, input);
        return { success: true } as const;
      }),
  }),

  audit: router({
    verify: adminProcedure.query(async () => verifyAuditChain(await requireDb())),
    forDesign: protectedProcedure.input(z.object({ designId: z.number().int() })).query(async ({ ctx, input }) => {
      const db = await requireDb();
      await assertMayReadEngineering(db, ctx.user);
      return db.select().from(auditEvents).where(eq(auditEvents.designId, input.designId)).orderBy(asc(auditEvents.seq));
    }),
  }),

  /** Certificates generated on payment before the containment. Read-only. */
  legacyCertificates: adminProcedure.query(async () => listLegacyCertificates(await requireDb())),
});
