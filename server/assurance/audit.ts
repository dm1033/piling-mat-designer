/**
 * Append-only, hash-chained audit trail.
 *
 * Each event carries the hash of the one before it, so removing, reordering
 * or editing any event breaks every hash after it. verifyAuditChain() walks
 * the chain and says where it first fails.
 *
 * An event is appended inside the same transaction as the change it records:
 * either both are committed or neither is.
 *
 * This detects tampering; it cannot prevent someone with database access from
 * rewriting the whole chain. Withdrawing UPDATE and DELETE on these tables
 * from the application's database user, and keeping a copy of the head hash
 * somewhere else, are deployment steps listed in docs/engineering-signoff.md.
 */
import { asc, eq } from "drizzle-orm";
import { auditEvents, auditHead, type AuditEvent } from "../../drizzle/schema";
import { canonicalJson } from "../../shared/canonical";
import type { Db, Tx } from "./db";
import { sha256Hex, utcNow } from "./hash";

export const AUDIT_GENESIS_HASH = "0".repeat(64);

export interface AuditInput {
  actorUserId: number | null;
  /** Name as known at the time, or a system label such as "stripe" */
  actorLabel: string;
  action: string;
  designId?: number | null;
  revisionId?: number | null;
  decision?: string | null;
  inputHash?: string | null;
  resultHash?: string | null;
  detail?: Record<string, unknown>;
}

type Hashed = Omit<AuditEvent, "id" | "hash">;

/** The text that is hashed for an event. Everything except its own id and hash. */
export function auditEventDigest(e: Hashed): string {
  return sha256Hex(
    canonicalJson({
      seq: e.seq,
      at: e.at,
      actorUserId: e.actorUserId,
      actorLabel: e.actorLabel,
      action: e.action,
      designId: e.designId,
      revisionId: e.revisionId,
      decision: e.decision,
      inputHash: e.inputHash,
      resultHash: e.resultHash,
      detail: e.detail,
      prevHash: e.prevHash,
    }),
  );
}

export async function appendAudit(tx: Tx, input: AuditInput): Promise<{ seq: number; hash: string }> {
  // Locks the single head row, so appends are strictly one at a time.
  const [head] = await tx.select().from(auditHead).where(eq(auditHead.id, 1)).for("update");
  if (!head) throw new Error("Audit trail is not initialised (audit_head row missing). Run the migrations.");

  const body: Hashed = {
    seq: head.seq + 1,
    at: utcNow(),
    actorUserId: input.actorUserId,
    actorLabel: input.actorLabel.slice(0, 256),
    action: input.action,
    designId: input.designId ?? null,
    revisionId: input.revisionId ?? null,
    decision: input.decision ?? null,
    inputHash: input.inputHash ?? null,
    resultHash: input.resultHash ?? null,
    detail: canonicalJson(input.detail ?? {}),
    prevHash: head.hash,
  };
  const hash = auditEventDigest(body);

  await tx.insert(auditEvents).values({ ...body, hash });
  await tx.update(auditHead).set({ seq: body.seq, hash }).where(eq(auditHead.id, 1));
  return { seq: body.seq, hash };
}

export type AuditVerification =
  | { ok: true; events: number; headHash: string }
  | { ok: false; events: number; firstBadSeq: number; problem: string };

export async function verifyAuditChain(db: Db | Tx): Promise<AuditVerification> {
  const events = await db.select().from(auditEvents).orderBy(asc(auditEvents.seq));
  let prevHash = AUDIT_GENESIS_HASH;
  let expectedSeq = 1;

  for (const e of events) {
    const bad = (problem: string): AuditVerification => ({ ok: false, events: events.length, firstBadSeq: e.seq, problem });
    if (e.seq !== expectedSeq) return bad(`expected event ${expectedSeq}, found ${e.seq}: an event is missing or out of order`);
    if (e.prevHash !== prevHash) return bad("does not follow the event before it");
    if (auditEventDigest(e) !== e.hash) return bad("content does not match its recorded hash");
    prevHash = e.hash;
    expectedSeq += 1;
  }

  const [head] = await db.select().from(auditHead).where(eq(auditHead.id, 1));
  if (!head) return { ok: false, events: events.length, firstBadSeq: 0, problem: "audit_head row missing" };
  if (head.seq !== events.length || head.hash !== prevHash) {
    return {
      ok: false,
      events: events.length,
      firstBadSeq: events.length + 1,
      problem: `head records ${head.seq} events; ${events.length} are present: events have been removed from the end, or the head altered`,
    };
  }
  return { ok: true, events: events.length, headHash: prevHash };
}
