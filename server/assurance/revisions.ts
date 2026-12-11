/**
 * Immutable design revisions and the sign-offs made against them.
 *
 * A revision is the server-validated inputs, the result the server computed
 * from them, the version of the code that computed it, and a hash of each. It
 * is written once. Changing anything about a design means a new revision,
 * which supersedes the last; sign-offs stay with the revision they were made
 * on and do not carry forward.
 */
import { TRPCError } from "@trpc/server";
import { and, asc, eq } from "drizzle-orm";
import {
  designRevisions,
  designs,
  revisionSignoffs,
  type Design,
  type DesignRevision,
  type EngineeringRole,
  type RevisionSignoff,
} from "../../drizzle/schema";
import { ENGINE_VERSION, SCREEN_VERSION } from "../../shared/engine-version";
import { validateAndCalculate } from "../validation";
import { appendAudit } from "./audit";
import { affectedRows, isDuplicateKey, type Db, type Tx } from "./db";
import { actorLabel, liveGrant, type Actor } from "./grants";
import { canonicalWithHash, sha256Hex, utcNow } from "./hash";
import { maySign, reviewStateOf, type ReviewState, type SigningVerdict } from "./independence";

/** The stored text must still hash to the stored hash, or the record has been altered. */
export function assertRevisionIntact(revision: DesignRevision): void {
  if (sha256Hex(revision.canonicalInputs) !== revision.inputHash || sha256Hex(revision.canonicalResult) !== revision.resultHash) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Revision ${revision.revisionNo} of design ${revision.designId} does not match its recorded hashes. It must not be relied on.`,
    });
  }
}

async function lockDesign(tx: Tx, designId: number): Promise<Design> {
  const [design] = await tx.select().from(designs).where(eq(designs.id, designId)).for("update");
  if (!design) throw new TRPCError({ code: "NOT_FOUND", message: "Design not found." });
  return design;
}

export async function createRevision(
  db: Db,
  actor: Actor,
  input: { designId: number; rawInputs: unknown; reason: string; requireDesignerGrant: boolean },
): Promise<DesignRevision> {
  const reason = input.reason.trim();
  if (!reason) throw new TRPCError({ code: "BAD_REQUEST", message: "State the reason for this revision." });

  // Screened and calculated on the server. A design the screen refuses cannot
  // become a revision, so nothing out of scope can ever be put up for sign-off.
  const { inputs, result } = validateAndCalculate(input.rawInputs);
  const canonicalInputs = canonicalWithHash(inputs);
  const canonicalResult = canonicalWithHash(result);

  return db.transaction(async tx => {
    const design = await lockDesign(tx, input.designId);
    if (input.requireDesignerGrant && !(await liveGrant(tx, actor.id, "designer"))) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Only a person with a designer grant can revise a design." });
    }

    const revisionNo = design.currentRevisionNo + 1;
    let revisionId: number;
    try {
      const inserted = await tx.insert(designRevisions).values({
        designId: design.id,
        revisionNo,
        canonicalInputs: canonicalInputs.text,
        inputHash: canonicalInputs.hash,
        canonicalResult: canonicalResult.text,
        resultHash: canonicalResult.hash,
        engineVersion: ENGINE_VERSION,
        screenVersion: SCREEN_VERSION,
        reason,
        createdByUserId: actor.id,
        createdAt: utcNow(),
      });
      revisionId = Number((inserted as unknown as [{ insertId: number }])[0].insertId);
    } catch (err) {
      if (isDuplicateKey(err)) throw new TRPCError({ code: "CONFLICT", message: "Another revision was recorded at the same time. Reload and try again." });
      throw err;
    }

    // Moves the pointer only if nobody else has moved it since it was read.
    const moved = await tx
      .update(designs)
      .set({ currentRevisionNo: revisionNo })
      .where(and(eq(designs.id, design.id), eq(designs.currentRevisionNo, design.currentRevisionNo)));
    if (affectedRows(moved) !== 1) {
      throw new TRPCError({ code: "CONFLICT", message: "Another revision was recorded at the same time. Reload and try again." });
    }

    await appendAudit(tx, {
      actorUserId: actor.id,
      actorLabel: actorLabel(actor),
      action: "revision.created",
      designId: design.id,
      revisionId,
      inputHash: canonicalInputs.hash,
      resultHash: canonicalResult.hash,
      detail: { revisionNo, supersedes: design.currentRevisionNo || null, reason, engineVersion: ENGINE_VERSION, screenVersion: SCREEN_VERSION },
    });

    const [row] = await tx.select().from(designRevisions).where(eq(designRevisions.id, revisionId));
    return row;
  });
}

export interface RevisionView {
  revision: DesignRevision;
  isCurrent: boolean;
  signoffs: RevisionSignoff[];
  reviewState: ReviewState;
}

export async function getRevisions(db: Db | Tx, designId: number): Promise<RevisionView[]> {
  const [design] = await db.select().from(designs).where(eq(designs.id, designId));
  if (!design) return [];
  const revisions = await db.select().from(designRevisions).where(eq(designRevisions.designId, designId)).orderBy(asc(designRevisions.revisionNo));
  const signoffs = await db.select().from(revisionSignoffs).where(eq(revisionSignoffs.designId, designId)).orderBy(asc(revisionSignoffs.id));
  return revisions.map(revision => {
    const own = signoffs.filter(s => s.revisionId === revision.id);
    return { revision, isCurrent: revision.revisionNo === design.currentRevisionNo, signoffs: own, reviewState: reviewStateOf(own) };
  });
}

export interface SignInput {
  designId: number;
  revisionNo: number;
  role: EngineeringRole;
  decision: "accepted" | "rejected";
  checkCategory: number;
  /** The signer states the hashes of what they reviewed; they must be this revision's */
  inputHash: string;
  resultHash: string;
  comment?: string;
}

export async function signRevision(db: Db, actor: Actor, input: SignInput): Promise<RevisionSignoff> {
  if (input.decision === "rejected" && !input.comment?.trim()) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "A rejection needs a stated reason." });
  }

  const outcome = await db.transaction(async (tx): Promise<{ verdict: SigningVerdict; signoff?: RevisionSignoff }> => {
    const design = await lockDesign(tx, input.designId);
    const [revision] = await tx
      .select()
      .from(designRevisions)
      .where(and(eq(designRevisions.designId, design.id), eq(designRevisions.revisionNo, input.revisionNo)));
    if (!revision) throw new TRPCError({ code: "NOT_FOUND", message: "Revision not found." });
    assertRevisionIntact(revision);

    const grant = await liveGrant(tx, actor.id, input.role);
    const signoffs = await tx.select().from(revisionSignoffs).where(eq(revisionSignoffs.revisionId, revision.id));
    const allRevisions = await tx.select({ by: designRevisions.createdByUserId }).from(designRevisions).where(eq(designRevisions.designId, design.id));
    const designerSigners = await tx
      .select({ by: revisionSignoffs.userId })
      .from(revisionSignoffs)
      .where(and(eq(revisionSignoffs.designId, design.id), eq(revisionSignoffs.role, "designer")));

    const verdict = maySign({
      role: input.role,
      decision: input.decision,
      signerUserId: actor.id,
      grant,
      checkCategory: input.checkCategory,
      inputHash: input.inputHash,
      resultHash: input.resultHash,
      revision: {
        isCurrent: revision.revisionNo === design.currentRevisionNo,
        inputHash: revision.inputHash,
        resultHash: revision.resultHash,
        signoffs,
      },
      involvedInDesign: [...allRevisions, ...designerSigners].map(r => r.by),
    });

    if (!verdict.ok) {
      // A refused attempt is recorded too. The transaction commits with the
      // refusal in the trail and no sign-off.
      await appendAudit(tx, {
        actorUserId: actor.id,
        actorLabel: actorLabel(actor),
        action: "signoff.refused",
        designId: design.id,
        revisionId: revision.id,
        decision: input.decision,
        inputHash: revision.inputHash,
        resultHash: revision.resultHash,
        detail: { role: input.role, code: verdict.code, reason: verdict.reason, checkCategory: input.checkCategory },
      });
      return { verdict };
    }

    let signoffId: number;
    try {
      const inserted = await tx.insert(revisionSignoffs).values({
        designId: design.id,
        revisionId: revision.id,
        role: input.role,
        decision: input.decision,
        userId: actor.id,
        grantId: grant!.id,
        signerName: actorLabel(actor),
        competenceBasis: grant!.competenceBasis,
        organisation: grant!.organisation,
        checkCategory: input.checkCategory,
        inputHash: revision.inputHash,
        resultHash: revision.resultHash,
        comment: input.comment?.trim() || null,
        signedAt: utcNow(),
      });
      signoffId = Number((inserted as unknown as [{ insertId: number }])[0].insertId);
    } catch (err) {
      if (isDuplicateKey(err)) throw new TRPCError({ code: "CONFLICT", message: `A ${input.role} decision is already recorded for this revision.` });
      throw err;
    }

    await appendAudit(tx, {
      actorUserId: actor.id,
      actorLabel: actorLabel(actor),
      action: "signoff.recorded",
      designId: design.id,
      revisionId: revision.id,
      decision: input.decision,
      inputHash: revision.inputHash,
      resultHash: revision.resultHash,
      detail: { role: input.role, signoffId, grantId: grant!.id, checkCategory: input.checkCategory, comment: input.comment?.trim() || null },
    });

    const [signoff] = await tx.select().from(revisionSignoffs).where(eq(revisionSignoffs.id, signoffId));
    return { verdict, signoff };
  });

  if (!outcome.verdict.ok) {
    const conflict = outcome.verdict.code === "already_decided" || outcome.verdict.code === "revision_superseded" || outcome.verdict.code === "revision_rejected";
    throw new TRPCError({ code: conflict ? "CONFLICT" : "FORBIDDEN", message: outcome.verdict.reason });
  }
  return outcome.signoff!;
}
