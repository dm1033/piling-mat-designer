/**
 * Issuing a document for an approved revision, and serving it afterwards.
 *
 * NOTHING CAN BE ISSUED. issueRevision() calls the release interlock in
 * issuance-hold.ts before it does anything else, and that interlock throws
 * unconditionally. The rest of this file is the path that will exist once
 * David Miller lifts the hold; it is exercised in tests only with the
 * interlock replaced and with synthetic bytes in place of a rendered pack.
 *
 * What is issued is stored: the exact bytes, their length and their SHA-256.
 * A download serves those bytes after re-checking the hash. Nothing is ever
 * re-rendered from the design row, which is mutable.
 */
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import {
  designRevisions,
  designs,
  engineerGrants,
  issuedDocuments,
  revisionSignoffs,
  type Design,
  type DesignRevision,
  type IssuedDocument,
  type RevisionSignoff,
} from "../../drizzle/schema";
import { assertOfficialIssuanceDisabled } from "../issuance-hold";
import { appendAudit } from "./audit";
import { isDuplicateKey, type Db } from "./db";
import { actorLabel, type Actor } from "./grants";
import { sha256Hex, utcNow } from "./hash";
import { reviewStateOf } from "./independence";
import { assertRevisionIntact } from "./revisions";

export const DESIGN_PACK_KIND = "design_pack_pdf";

export interface IssueMaterial {
  design: Design;
  revision: DesignRevision;
  /** Parsed from the revision's stored canonical text, never from the design row */
  inputs: unknown;
  result: unknown;
  signoffs: RevisionSignoff[];
}

export type Renderer = (material: IssueMaterial) => Promise<Buffer>;

/**
 * The interlock is declared as returning never, so the compiler treats every
 * line after a direct call as unreachable (which, today, it is). Calling it
 * through this binding keeps the rest of the function type-checked.
 */
const releaseInterlock: () => void = assertOfficialIssuanceDisabled;

function refuse(message: string): never {
  throw new TRPCError({ code: "PRECONDITION_FAILED", message });
}

export async function issueRevision(db: Db, actor: Actor, input: { designId: number }, render: Renderer): Promise<Omit<IssuedDocument, "content">> {
  // Release interlock. Throws unconditionally; see issuance-hold.ts.
  releaseInterlock();

  return db.transaction(async tx => {
    const [design] = await tx.select().from(designs).where(eq(designs.id, input.designId)).for("update");
    if (!design) throw new TRPCError({ code: "NOT_FOUND", message: "Design not found." });
    if (design.paymentStatus !== "completed") refuse("Payment for this design is not complete, or has been reversed.");
    if (design.currentRevisionNo < 1) refuse("This design has no revision on record.");

    const [revision] = await tx
      .select()
      .from(designRevisions)
      .where(and(eq(designRevisions.designId, design.id), eq(designRevisions.revisionNo, design.currentRevisionNo)));
    if (!revision) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Current revision is missing." });
    assertRevisionIntact(revision);

    const signoffs = await tx.select().from(revisionSignoffs).where(eq(revisionSignoffs.revisionId, revision.id));
    if (reviewStateOf(signoffs) !== "approved") refuse("The current revision has not been signed by a designer, a checker and an approver.");
    for (const s of signoffs) {
      if (s.inputHash !== revision.inputHash || s.resultHash !== revision.resultHash) {
        refuse(`The ${s.role} sign-off is for different content from this revision.`);
      }
      const [grant] = await tx.select().from(engineerGrants).where(eq(engineerGrants.id, s.grantId));
      if (!grant || grant.revokedAt) refuse(`The ${s.role}'s grant has been revoked since they signed. The revision must be signed again by someone who holds one.`);
    }

    const approver = signoffs.find(s => s.role === "approver")!;
    if (approver.userId !== actor.id) refuse("Only the approver who signed this revision can issue it.");

    const bytes = await render({
      design,
      revision,
      inputs: JSON.parse(revision.canonicalInputs),
      result: JSON.parse(revision.canonicalResult),
      signoffs,
    });
    if (!Buffer.isBuffer(bytes) || bytes.length === 0) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Nothing was rendered." });

    const sha256 = sha256Hex(bytes);
    const issuedAt = utcNow();
    let id: number;
    try {
      const inserted = await tx.insert(issuedDocuments).values({
        designId: design.id,
        revisionId: revision.id,
        kind: DESIGN_PACK_KIND,
        sha256,
        byteLength: bytes.length,
        content: bytes,
        issuedByUserId: actor.id,
        issuedAt,
      });
      id = Number((inserted as unknown as [{ insertId: number }])[0].insertId);
    } catch (err) {
      if (isDuplicateKey(err)) throw new TRPCError({ code: "CONFLICT", message: "A document has already been issued for this revision." });
      throw err;
    }

    await appendAudit(tx, {
      actorUserId: actor.id,
      actorLabel: actorLabel(actor),
      action: "document.issued",
      designId: design.id,
      revisionId: revision.id,
      decision: "issued",
      inputHash: revision.inputHash,
      resultHash: revision.resultHash,
      detail: { documentId: id, kind: DESIGN_PACK_KIND, sha256, byteLength: bytes.length, revisionNo: revision.revisionNo },
    });

    return { id, designId: design.id, revisionId: revision.id, kind: DESIGN_PACK_KIND, sha256, byteLength: bytes.length, issuedByUserId: actor.id, issuedAt };
  });
}

/** Whether a stored document exists for the design's current revision. Reads only. */
export async function currentIssuedDocument(db: Db, designId: number): Promise<Omit<IssuedDocument, "content"> | undefined> {
  const [design] = await db.select().from(designs).where(eq(designs.id, designId));
  if (!design || design.currentRevisionNo < 1) return undefined;
  const [revision] = await db
    .select({ id: designRevisions.id })
    .from(designRevisions)
    .where(and(eq(designRevisions.designId, designId), eq(designRevisions.revisionNo, design.currentRevisionNo)));
  if (!revision) return undefined;
  const [doc] = await db
    .select({
      id: issuedDocuments.id,
      designId: issuedDocuments.designId,
      revisionId: issuedDocuments.revisionId,
      kind: issuedDocuments.kind,
      sha256: issuedDocuments.sha256,
      byteLength: issuedDocuments.byteLength,
      issuedByUserId: issuedDocuments.issuedByUserId,
      issuedAt: issuedDocuments.issuedAt,
    })
    .from(issuedDocuments)
    .where(and(eq(issuedDocuments.revisionId, revision.id), eq(issuedDocuments.kind, DESIGN_PACK_KIND)));
  return doc;
}

/**
 * The stored bytes of the document issued for the design's current revision.
 * Refuses if the stored bytes no longer match their recorded hash.
 */
export async function downloadIssuedDocument(db: Db, actor: Actor, input: { designId: number }): Promise<{ bytes: Buffer; sha256: string; issuedAt: string }> {
  return db.transaction(async tx => {
    const [design] = await tx.select().from(designs).where(eq(designs.id, input.designId)).for("update");
    if (!design || (design.userId !== actor.id && actor.role !== "admin")) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Design not found." });
    }
    if (design.paymentStatus !== "completed") refuse("Payment for this design is not complete, or has been reversed.");

    const [revision] = await tx
      .select()
      .from(designRevisions)
      .where(and(eq(designRevisions.designId, design.id), eq(designRevisions.revisionNo, design.currentRevisionNo)));
    const [doc] = revision
      ? await tx.select().from(issuedDocuments).where(and(eq(issuedDocuments.revisionId, revision.id), eq(issuedDocuments.kind, DESIGN_PACK_KIND)))
      : [];
    if (!revision || !doc) throw new TRPCError({ code: "NOT_FOUND", message: "No document has been issued for the current revision of this design." });

    const bytes = Buffer.from(doc.content);
    const intact = bytes.length === doc.byteLength && sha256Hex(bytes) === doc.sha256;
    await appendAudit(tx, {
      actorUserId: actor.id,
      actorLabel: actorLabel(actor),
      action: intact ? "document.downloaded" : "document.integrity_failed",
      designId: design.id,
      revisionId: revision.id,
      inputHash: revision.inputHash,
      resultHash: revision.resultHash,
      detail: { documentId: doc.id, sha256: doc.sha256 },
    });
    if (!intact) return { bytes: Buffer.alloc(0), sha256: "", issuedAt: "" };
    return { bytes, sha256: doc.sha256, issuedAt: doc.issuedAt };
  }).then(r => {
    if (!r.sha256) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The stored document does not match its recorded hash and has not been served." });
    }
    return r;
  });
}
