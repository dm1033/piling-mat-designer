/**
 * Tests that need a real database. They are skipped unless TEST_DATABASE_URL
 * is set (see testdb.ts); `pnpm test:db` fails instead of skipping.
 *
 * All data here is synthetic. Where a document is "issued" the release
 * interlock has been replaced for that test and the bytes stored are a short
 * marker string, not a rendered design pack. No email is sent anywhere.
 */
import { TRPCError } from "@trpc/server";
import { eq, sql } from "drizzle-orm";
import express from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";
import Stripe from "stripe";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  auditEvents,
  cpdRequests,
  designRevisions,
  designs,
  engineerGrants,
  issuedDocuments,
  paymentEvents,
  revisionSignoffs,
  users,
  type EngineeringRole,
} from "../../drizzle/schema";
import { ENGINE_VERSION } from "../../shared/engine-version";
import { freshDatabase, TEST_DATABASE_URL, type TestDatabase } from "./testdb";

// The release interlock, replaceable per test. With lifted === false (the
// default, restored after every test) the REAL interlock runs and throws.
const hold = vi.hoisted(() => ({ lifted: false }));
vi.mock("../issuance-hold", async importOriginal => {
  const actual = await importOriginal<typeof import("../issuance-hold")>();
  return {
    ...actual,
    assertOfficialIssuanceDisabled: () => {
      if (!hold.lifted) actual.assertOfficialIssuanceDisabled();
    },
  };
});
const notifyOwner = vi.hoisted(() => vi.fn().mockResolvedValue(true));
vi.mock("../_core/notification", () => ({ notifyOwner }));

if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const { appendAudit, auditEventDigest, verifyAuditChain } = await import("./audit");
const { grantEngineeringRole, revokeEngineeringGrant } = await import("./grants");
const { createRevision, getRevisions, signRevision } = await import("./revisions");
const { issueRevision, downloadIssuedDocument, currentIssuedDocument } = await import("./issuance");
const { processStripeEvent } = await import("./payments");
const { listLegacyCertificates } = await import("./legacy");
const { issueStateOf } = await import("../issue-state");
const { appRouter } = await import("../routers");
const { registerStripeWebhook } = await import("../stripe-webhook");

if (process.env.REQUIRE_TEST_DB && !TEST_DATABASE_URL) {
  throw new Error("REQUIRE_TEST_DB is set but TEST_DATABASE_URL is not: the database tests would be skipped.");
}

const VALID = { subgradeType: "cohesive", cu: 40, phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false };
const VALID_B = { ...VALID, cu: 50 };
const OUT_OF_SCOPE = { ...VALID, phiPlatform: 35 }; // platform material inadequate

type Person = { id: number; name: string; role: "user" | "admin"; openId: string; email: string | null };

describe.skipIf(!TEST_DATABASE_URL)("engineering assurance, against a real database", () => {
  let t: TestDatabase;
  let n = 0;

  beforeAll(async () => {
    t = await freshDatabase();
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(async () => {
    await t.clear();
    hold.lifted = false;
    vi.clearAllMocks();
  });

  // ── helpers ──────────────────────────────────────────────────────────
  async function person(name: string, role: "user" | "admin" = "user"): Promise<Person> {
    n += 1;
    const openId = `test-${n}-${name.replace(/\W/g, "")}`;
    const [res] = await t.db.insert(users).values({ openId, name, role, email: `${openId}@example.test` });
    return { id: Number((res as { insertId: number }).insertId), name, role, openId, email: `${openId}@example.test` };
  }

  async function design(owner: Person, over: Partial<typeof designs.$inferInsert> = {}): Promise<number> {
    n += 1;
    const [res] = await t.db.insert(designs).values({
      userId: owner.id,
      certificateRef: `BRE470-TEST-${String(n).padStart(5, "0")}`,
      amountPence: 29999,
      paymentStatus: "completed",
      projectName: "Synthetic project",
      calculationInputs: VALID,
      stripeSessionId: `cs_test_${n}`,
      stripePaymentIntentId: `pi_test_${n}`,
      ...over,
    });
    return Number((res as { insertId: number }).insertId);
  }

  const designRow = async (id: number) => (await t.db.select().from(designs).where(eq(designs.id, id)))[0];

  async function grant(admin: Person, to: Person, role: EngineeringRole, maxCategory = 2, organisation = "Synthetic Engineering Ltd") {
    return grantEngineeringRole(t.db, admin, { userId: to.id, role, maxCategory, organisation, competenceBasis: "Synthetic test grant, not a real qualification" });
  }

  /** An admin, a customer and three engineers each holding one grant. */
  async function team(maxCategory = 2) {
    const admin = await person("Ada Admin", "admin");
    const customer = await person("Cal Customer");
    const designer = await person("Dee Designer");
    const checker = await person("Chi Checker");
    const approver = await person("Abe Approver");
    await grant(admin, designer, "designer", maxCategory);
    await grant(admin, checker, "checker", maxCategory);
    await grant(admin, approver, "approver", maxCategory);
    return { admin, customer, designer, checker, approver };
  }

  async function firstRevision(customer: Person, designId: number, inputs: unknown = VALID) {
    return createRevision(t.db, customer, { designId, rawInputs: inputs, reason: "Submitted by customer", requireDesignerGrant: false });
  }

  const sign = (who: Person, designId: number, rev: { revisionNo: number; inputHash: string; resultHash: string }, role: EngineeringRole, over: Record<string, unknown> = {}) =>
    signRevision(t.db, who, { designId, revisionNo: rev.revisionNo, role, decision: "accepted", checkCategory: 1, inputHash: rev.inputHash, resultHash: rev.resultHash, ...over });

  async function approved() {
    const people = await team();
    const designId = await design(people.customer);
    const rev = await firstRevision(people.customer, designId);
    await sign(people.designer, designId, rev, "designer");
    await sign(people.checker, designId, rev, "checker");
    await sign(people.approver, designId, rev, "approver");
    return { ...people, designId, rev };
  }

  const SYNTHETIC_BYTES = Buffer.from("%PDF-SYNTHETIC test bytes, not a design pack");
  const render = vi.fn(async () => SYNTHETIC_BYTES);

  const code = async (p: Promise<unknown>) => {
    try {
      await p;
      return "ok";
    } catch (e) {
      return e instanceof TRPCError ? e.code : `threw: ${(e as Error).message}`;
    }
  };
  const count = async (table: Parameters<typeof t.db.select>[0] extends never ? never : any) =>
    Number((await t.db.select({ c: sql<number>`count(*)` }).from(table))[0].c);
  const actions = async () => (await t.db.select({ a: auditEvents.action }).from(auditEvents).orderBy(auditEvents.seq)).map(r => r.a);

  // ── audit trail ──────────────────────────────────────────────────────
  describe("audit trail", () => {
    const event = (i: number) => ({ actorUserId: null, actorLabel: "test", action: "test.event", detail: { i } });

    it("chains events and verifies", async () => {
      for (let i = 0; i < 5; i++) await t.db.transaction(tx => appendAudit(tx, event(i)));
      const v = await verifyAuditChain(t.db);
      expect(v).toMatchObject({ ok: true, events: 5 });
    });

    it("an empty trail verifies", async () => {
      expect(await verifyAuditChain(t.db)).toMatchObject({ ok: true, events: 0 });
    });

    it("keeps one unbroken sequence under 25 simultaneous appends", async () => {
      await Promise.all(Array.from({ length: 25 }, (_, i) => t.db.transaction(tx => appendAudit(tx, event(i)))));
      const seqs = (await t.db.select({ s: auditEvents.seq }).from(auditEvents).orderBy(auditEvents.seq)).map(r => r.s);
      expect(seqs).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
      expect(await verifyAuditChain(t.db)).toMatchObject({ ok: true, events: 25 });
    });

    it("an event is not kept if the change it records is rolled back", async () => {
      await expect(
        t.db.transaction(async tx => {
          await appendAudit(tx, event(1));
          throw new Error("the change failed");
        }),
      ).rejects.toThrow("the change failed");
      expect(await count(auditEvents)).toBe(0);
      expect(await verifyAuditChain(t.db)).toMatchObject({ ok: true, events: 0 });
    });

    describe("detects tampering", () => {
      beforeEach(async () => {
        for (let i = 0; i < 4; i++) await t.db.transaction(tx => appendAudit(tx, event(i)));
      });

      it("an edited event", async () => {
        await t.pool.query("UPDATE audit_events SET detail = '{\"i\":99}' WHERE seq = 2");
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 2 });
      });
      it("an edited actor", async () => {
        await t.pool.query("UPDATE audit_events SET actorLabel = 'someone else' WHERE seq = 3");
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 3 });
      });
      it("an edited timestamp", async () => {
        await t.pool.query("UPDATE audit_events SET at = '2020-01-01T00:00:00.000Z' WHERE seq = 1");
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 1 });
      });
      it("a removed event in the middle", async () => {
        await t.pool.query("DELETE FROM audit_events WHERE seq = 2");
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 3 });
      });
      it("a removed event at the end", async () => {
        await t.pool.query("DELETE FROM audit_events WHERE seq = 4");
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 4 });
      });
      it("an event with a made-up hash", async () => {
        await t.pool.query("UPDATE audit_events SET hash = REPEAT('f', 64) WHERE seq = 2");
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 2 });
      });
      it("an event carefully rewritten, with its own hash correctly recomputed", async () => {
        // The forger changes what event 2 says and gives it a valid hash of the
        // new content. Event 2 now checks out on its own; the break shows at
        // event 3, which still points at the hash of the original.
        const [original] = await t.db.select().from(auditEvents).where(eq(auditEvents.seq, 2));
        const forged = { ...original, actorLabel: "someone else", detail: '{"i":99}' };
        await t.pool.query("UPDATE audit_events SET actorLabel = ?, detail = ?, hash = ? WHERE seq = 2", [forged.actorLabel, forged.detail, auditEventDigest(forged)]);
        expect(await verifyAuditChain(t.db)).toMatchObject({ ok: false, firstBadSeq: 3 });
      });
      it("the last event carefully rewritten, with its own hash correctly recomputed", async () => {
        // Nothing follows event 4, so only the head can show this.
        const [original] = await t.db.select().from(auditEvents).where(eq(auditEvents.seq, 4));
        const forged = { ...original, detail: '{"i":99}' };
        await t.pool.query("UPDATE audit_events SET detail = ?, hash = ? WHERE seq = 4", [forged.detail, auditEventDigest(forged)]);
        expect((await verifyAuditChain(t.db)).ok).toBe(false);
      });
    });
  });

  // ── grants ───────────────────────────────────────────────────────────
  describe("engineering grants", () => {
    it("an admin can record a grant for someone else, and it is audited", async () => {
      const admin = await person("Ada", "admin");
      const eng = await person("Eng");
      const g = await grant(admin, eng, "checker", 2);
      expect(g).toMatchObject({ userId: eng.id, role: "checker", maxCategory: 2, grantedByUserId: admin.id, revokedAt: null });
      expect(await actions()).toEqual(["grant.recorded"]);
    });

    it("an admin cannot record a grant for themselves", async () => {
      const admin = await person("Ada", "admin");
      expect(await code(grant(admin, admin, "approver"))).toBe("FORBIDDEN");
      expect(await count(engineerGrants)).toBe(0);
    });

    it("someone who is not an admin cannot record a grant", async () => {
      const a = await person("A");
      const b = await person("B");
      expect(await code(grant(a, b, "designer"))).toBe("FORBIDDEN");
      expect(await count(engineerGrants)).toBe(0);
    });

    it("needs a stated basis and organisation", async () => {
      const admin = await person("Ada", "admin");
      const eng = await person("Eng");
      const base = { userId: eng.id, role: "designer" as const, maxCategory: 1 };
      expect(await code(grantEngineeringRole(t.db, admin, { ...base, competenceBasis: "ok", organisation: "X Ltd" }))).toBe("BAD_REQUEST");
      expect(await code(grantEngineeringRole(t.db, admin, { ...base, competenceBasis: "A sufficiently stated basis", organisation: "  " }))).toBe("BAD_REQUEST");
      expect(await code(grantEngineeringRole(t.db, admin, { ...base, maxCategory: 4, competenceBasis: "A sufficiently stated basis", organisation: "X Ltd" }))).toBe("BAD_REQUEST");
    });

    it("one live grant per person per role, even when two are recorded at once", async () => {
      const admin = await person("Ada", "admin");
      const eng = await person("Eng");
      const results = await Promise.all([1, 2, 3, 4].map(() => code(grant(admin, eng, "checker"))));
      expect(results.filter(r => r === "ok")).toHaveLength(1);
      expect(await count(engineerGrants)).toBe(1);
    });

    it("can be revoked once, with a reason, and that is audited", async () => {
      const admin = await person("Ada", "admin");
      const eng = await person("Eng");
      const g = await grant(admin, eng, "checker");
      expect(await code(revokeEngineeringGrant(t.db, admin, { grantId: g.id, reason: " " }))).toBe("BAD_REQUEST");
      await revokeEngineeringGrant(t.db, admin, { grantId: g.id, reason: "Left the company" });
      expect(await code(revokeEngineeringGrant(t.db, admin, { grantId: g.id, reason: "again" }))).toBe("CONFLICT");
      expect(await actions()).toEqual(["grant.recorded", "grant.revoked"]);
      expect(await code(revokeEngineeringGrant(t.db, eng, { grantId: g.id, reason: "x" }))).toBe("FORBIDDEN");
    });
  });

  // ── revisions ────────────────────────────────────────────────────────
  describe("revisions", () => {
    it("records the server's own inputs and result with a hash of each", async () => {
      const customer = await person("Cal");
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);

      expect(rev.revisionNo).toBe(1);
      expect(rev.engineVersion).toBe(ENGINE_VERSION);
      expect(JSON.parse(rev.canonicalInputs)).toMatchObject({ cu: 40, W: 0.7 });
      expect(JSON.parse(rev.canonicalResult).designThicknessMm).toBe(875);
      expect(rev.inputHash).toMatch(/^[0-9a-f]{64}$/);
      expect(rev.resultHash).not.toBe(rev.inputHash);
      expect((await designRow(designId)).currentRevisionNo).toBe(1);
      expect(await actions()).toEqual(["revision.created"]);
    });

    it("the same inputs in a different key order give the same hash", async () => {
      const customer = await person("Cal");
      const a = await firstRevision(customer, await design(customer), VALID);
      const reordered = Object.fromEntries(Object.entries(VALID).reverse());
      const b = await firstRevision(customer, await design(customer), reordered);
      expect(b.inputHash).toBe(a.inputHash);
      expect(b.resultHash).toBe(a.resultHash);
    });

    it("a design the screen refuses cannot become a revision", async () => {
      const customer = await person("Cal");
      const designId = await design(customer);
      expect(await code(firstRevision(customer, designId, OUT_OF_SCOPE))).toBe("BAD_REQUEST");
      expect(await count(designRevisions)).toBe(0);
      expect((await designRow(designId)).currentRevisionNo).toBe(0);
    });

    it("a later revision supersedes the last and leaves it exactly as it was", async () => {
      const { customer, designer } = await team();
      const designId = await design(customer);
      const r1 = await firstRevision(customer, designId);
      const r2 = await createRevision(t.db, designer, { designId, rawInputs: VALID_B, reason: "cu revised after site testing", requireDesignerGrant: true });

      expect(r2.revisionNo).toBe(2);
      expect(r2.inputHash).not.toBe(r1.inputHash);
      const views = await getRevisions(t.db, designId);
      expect(views.map(v => [v.revision.revisionNo, v.isCurrent])).toEqual([[1, false], [2, true]]);
      expect(views[0].revision).toEqual(r1);
    });

    it("only someone with a designer grant can revise a design", async () => {
      const { admin, customer, checker } = await team();
      const designId = await design(customer);
      await firstRevision(customer, designId);
      for (const who of [admin, customer, checker]) {
        expect(await code(createRevision(t.db, who, { designId, rawInputs: VALID_B, reason: "x", requireDesignerGrant: true })), who.name).toBe("FORBIDDEN");
      }
      expect(await count(designRevisions)).toBe(1);
    });

    it("needs a reason", async () => {
      const customer = await person("Cal");
      expect(await code(createRevision(t.db, customer, { designId: await design(customer), rawInputs: VALID, reason: "  ", requireDesignerGrant: false }))).toBe("BAD_REQUEST");
    });

    it("eight simultaneous revisions get eight different numbers and no gaps", async () => {
      const { customer, designer } = await team();
      const designId = await design(customer);
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          code(createRevision(t.db, designer, { designId, rawInputs: { ...VALID, cu: 40 + i }, reason: `r${i}`, requireDesignerGrant: true })),
        ),
      );
      const ok = results.filter(r => r === "ok").length;
      const numbers = (await t.db.select({ no: designRevisions.revisionNo }).from(designRevisions).orderBy(designRevisions.revisionNo)).map(r => r.no);
      expect(ok).toBeGreaterThan(0);
      expect(numbers).toEqual(Array.from({ length: ok }, (_, i) => i + 1));
      expect((await designRow(designId)).currentRevisionNo).toBe(ok);
      expect(await verifyAuditChain(t.db)).toMatchObject({ ok: true });
    });

    it("there is no code path that updates or deletes a revision", async () => {
      const src = (await import("node:fs")).readFileSync("server/assurance/revisions.ts", "utf8") +
        (await import("node:fs")).readFileSync("server/assurance/issuance.ts", "utf8");
      expect(src).not.toMatch(/\.update\(designRevisions\)|\.delete\(designRevisions\)/);
      expect(src).not.toMatch(/\.update\(revisionSignoffs\)|\.delete\(revisionSignoffs\)/);
      expect(src).not.toMatch(/\.update\(issuedDocuments\)|\.delete\(issuedDocuments\)/);
    });
  });

  // ── sign-off ─────────────────────────────────────────────────────────
  describe("sign-off", () => {
    it("designer, checker and approver sign in turn, each recorded with who and what", async () => {
      const { designer, checker, approver, designId, rev } = await approved();
      const [view] = await getRevisions(t.db, designId);
      expect(view.reviewState).toBe("approved");
      expect(view.signoffs.map(s => [s.role, s.userId, s.signerName, s.inputHash, s.resultHash])).toEqual([
        ["designer", designer.id, "Dee Designer", rev.inputHash, rev.resultHash],
        ["checker", checker.id, "Chi Checker", rev.inputHash, rev.resultHash],
        ["approver", approver.id, "Abe Approver", rev.inputHash, rev.resultHash],
      ]);
      const signed = (await t.db.select().from(auditEvents).where(eq(auditEvents.action, "signoff.recorded")));
      expect(signed).toHaveLength(3);
      for (const e of signed) {
        expect(e.at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
        expect(e).toMatchObject({ decision: "accepted", inputHash: rev.inputHash, resultHash: rev.resultHash });
      }
      expect(await verifyAuditChain(t.db)).toMatchObject({ ok: true });
    });

    it("an admin with no grant cannot sign in any role, and the attempt is recorded", async () => {
      const { admin, customer } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      for (const role of ["designer", "checker", "approver"] as const) {
        expect(await code(sign(admin, designId, rev, role)), role).toBe("FORBIDDEN");
      }
      expect(await count(revisionSignoffs)).toBe(0);
      const refused = await t.db.select().from(auditEvents).where(eq(auditEvents.action, "signoff.refused"));
      expect(refused).toHaveLength(3);
      expect(JSON.parse(refused[0].detail)).toMatchObject({ code: "no_grant", role: "designer" });
    });

    it("the customer who bought the design cannot sign it", async () => {
      const { customer } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      expect(await code(sign(customer, designId, rev, "designer"))).toBe("FORBIDDEN");
    });

    it("a designer who also holds a checker grant cannot check their own design", async () => {
      const { admin, customer, designer } = await team();
      await grant(admin, designer, "checker");
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      await sign(designer, designId, rev, "designer");
      expect(await code(sign(designer, designId, rev, "checker"))).toBe("FORBIDDEN");
      expect(await count(revisionSignoffs)).toBe(1);
    });

    it("category 3 needs a checker from another organisation", async () => {
      const { admin, customer, designer, checker } = await team(3);
      const outsider = await person("Out Sider");
      await grantEngineeringRole(t.db, admin, { userId: outsider.id, role: "checker", maxCategory: 3, organisation: "Independent Checkers Ltd", competenceBasis: "Synthetic test grant, not a real qualification" });
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      await sign(designer, designId, rev, "designer", { checkCategory: 3 });
      expect(await code(sign(checker, designId, rev, "checker", { checkCategory: 3 }))).toBe("FORBIDDEN");
      expect(await code(sign(outsider, designId, rev, "checker", { checkCategory: 3 }))).toBe("ok");
    });

    it("category 2 refuses a checker who authored an earlier revision of the design", async () => {
      const { admin, customer, designer, checker } = await team();
      await grant(admin, checker, "designer");
      const designId = await design(customer);
      await firstRevision(customer, designId);
      await createRevision(t.db, checker, { designId, rawInputs: VALID_B, reason: "first attempt", requireDesignerGrant: true });
      const r3 = await createRevision(t.db, designer, { designId, rawInputs: VALID, reason: "reverted", requireDesignerGrant: true });
      await sign(designer, designId, r3, "designer", { checkCategory: 2 });
      expect(await code(sign(checker, designId, r3, "checker", { checkCategory: 2 }))).toBe("FORBIDDEN");
    });

    it("a category above the signer's grant is refused", async () => {
      const { customer, designer } = await team(1);
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      expect(await code(sign(designer, designId, rev, "designer", { checkCategory: 2 }))).toBe("FORBIDDEN");
    });

    it("a sign-off must name the content it is for", async () => {
      const { customer, designer } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      expect(await code(sign(designer, designId, { ...rev, resultHash: "0".repeat(64) }, "designer"))).toBe("FORBIDDEN");
      expect(await count(revisionSignoffs)).toBe(0);
    });

    it("a superseded revision cannot be signed, and its sign-offs do not carry forward", async () => {
      const { customer, designer, checker } = await team();
      const designId = await design(customer);
      const r1 = await firstRevision(customer, designId);
      await sign(designer, designId, r1, "designer");
      const r2 = await createRevision(t.db, designer, { designId, rawInputs: VALID_B, reason: "revised", requireDesignerGrant: true });

      expect(await code(sign(checker, designId, r1, "checker"))).toBe("CONFLICT");
      // Revision 2 starts unsigned; the checker cannot sign it before a designer has.
      expect(await code(sign(checker, designId, r2, "checker"))).toBe("FORBIDDEN");
      const views = await getRevisions(t.db, designId);
      expect(views.map(v => v.reviewState)).toEqual(["awaiting_checker", "awaiting_designer"]);
    });

    it("a rejection needs a reason, is final for the revision, and is recorded", async () => {
      const { customer, designer, checker, approver } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      await sign(designer, designId, rev, "designer");
      expect(await code(sign(checker, designId, rev, "checker", { decision: "rejected" }))).toBe("BAD_REQUEST");
      await sign(checker, designId, rev, "checker", { decision: "rejected", comment: "Ground data does not support cu 40" });
      expect(await code(sign(approver, designId, rev, "approver"))).toBe("CONFLICT");
      expect((await getRevisions(t.db, designId))[0].reviewState).toBe("rejected");
      const [e] = await t.db.select().from(auditEvents).where(eq(auditEvents.decision, "rejected"));
      expect(e.action).toBe("signoff.recorded");
    });

    it("when two checkers sign at the same moment, exactly one sign-off is recorded", async () => {
      const { admin, customer, designer, checker } = await team();
      const others = await Promise.all(["C2", "C3", "C4", "C5"].map(name => person(name)));
      for (const o of others) await grant(admin, o, "checker");
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      await sign(designer, designId, rev, "designer");

      const results = await Promise.all([checker, ...others].map(c => code(sign(c, designId, rev, "checker"))));
      expect(results.filter(r => r === "ok")).toHaveLength(1);
      expect(results.filter(r => r === "CONFLICT")).toHaveLength(4);
      const rows = await t.db.select().from(revisionSignoffs).where(eq(revisionSignoffs.role, "checker"));
      expect(rows).toHaveLength(1);
      expect(await verifyAuditChain(t.db)).toMatchObject({ ok: true });
    });

    it("a sign-off racing a new revision never lands on the superseded revision as current", async () => {
      const { customer, designer, checker } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      await sign(designer, designId, rev, "designer");
      const [signed, revised] = await Promise.all([
        code(sign(checker, designId, rev, "checker")),
        code(createRevision(t.db, designer, { designId, rawInputs: VALID_B, reason: "revised", requireDesignerGrant: true })),
      ]);
      expect(revised).toBe("ok");
      expect(["ok", "CONFLICT"]).toContain(signed);
      // Whichever order they ran in, the current revision (2) carries no sign-off.
      const views = await getRevisions(t.db, designId);
      expect(views.find(v => v.isCurrent)!.signoffs).toEqual([]);
    });

    it("a sign-off waits while anything else holds the design, then sees what that did", async () => {
      // Shows the row lock is really taken: a second connection holds the
      // design row, supersedes the revision, and only then lets go.
      const { customer, designer } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);

      const other = await t.pool.getConnection();
      try {
        await other.beginTransaction();
        await other.query("SELECT id FROM designs WHERE id = ? FOR UPDATE", [designId]);

        let settled = false;
        const attempt = code(sign(designer, designId, rev, "designer")).then(r => {
          settled = true;
          return r;
        });
        await new Promise(r => setTimeout(r, 400));
        expect(settled).toBe(false);

        await other.query("UPDATE designs SET currentRevisionNo = 2 WHERE id = ?", [designId]);
        await other.commit();
        expect(await attempt).toBe("CONFLICT"); // revision 1 is no longer current
      } finally {
        other.release();
      }
      expect(await count(revisionSignoffs)).toBe(0);
    });

    it("a revision altered in the database is refused when someone tries to sign it", async () => {
      const { customer, designer } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      await t.pool.query("UPDATE design_revisions SET canonicalResult = REPLACE(canonicalResult, '875', '300') WHERE id = ?", [rev.id]);
      expect(await code(sign(designer, designId, rev, "designer"))).toBe("INTERNAL_SERVER_ERROR");
      expect(await count(revisionSignoffs)).toBe(0);
    });
  });

  // ── issuance and stored documents ────────────────────────────────────
  describe("issuance", () => {
    it("THE HOLD: a fully signed, paid design still cannot be issued", async () => {
      const { approver, designId } = await approved();
      await expect(issueRevision(t.db, approver, { designId }, render)).rejects.toThrow(/issuance is disabled/i);
      expect(render).not.toHaveBeenCalled();
      expect(await count(issuedDocuments)).toBe(0);
      expect(await currentIssuedDocument(t.db, designId)).toBeUndefined();
      expect(issueStateOf(await designRow(designId), false)).toBe("awaiting_review");
    });

    it("THE HOLD: holds through the API as well", async () => {
      const { approver, designId } = await approved();
      const caller = appRouter.createCaller({ user: approver as never, req: { headers: {} } as never, res: {} as never });
      await expect(caller.engineering.issue({ designId })).rejects.toThrow(/issuance is disabled/i);
      expect(await count(issuedDocuments)).toBe(0);
    });

    describe("with the interlock replaced for the test, and synthetic bytes", () => {
      beforeEach(() => {
        hold.lifted = true;
      });
      afterEach(() => {
        hold.lifted = false;
      });

      it("stores the exact bytes with their hash, and records the issue", async () => {
        const { approver, designId, rev } = await approved();
        const doc = await issueRevision(t.db, approver, { designId }, render);
        const { createHash } = await import("node:crypto");
        expect(doc.sha256).toBe(createHash("sha256").update(SYNTHETIC_BYTES).digest("hex"));
        expect(doc.byteLength).toBe(SYNTHETIC_BYTES.length);

        const [stored] = await t.db.select().from(issuedDocuments);
        expect(Buffer.from(stored.content).equals(SYNTHETIC_BYTES)).toBe(true);
        const [e] = await t.db.select().from(auditEvents).where(eq(auditEvents.action, "document.issued"));
        expect(e).toMatchObject({ actorUserId: approver.id, decision: "issued", inputHash: rev.inputHash, resultHash: rev.resultHash });
        expect(JSON.parse(e.detail).sha256).toBe(doc.sha256);
        expect(issueStateOf(await designRow(designId), true)).toBe("issued");
      });

      it("renders from the stored revision, not from the design row", async () => {
        const { approver, designId } = await approved();
        // The mutable row is changed after approval; the pack must not follow it.
        await t.pool.query("UPDATE designs SET calculationInputs = ?, calculationResult = ? WHERE id = ?", [JSON.stringify({ cu: 1 }), JSON.stringify({ designThicknessMm: 1 }), designId]);
        await issueRevision(t.db, approver, { designId }, render);
        const material = render.mock.calls[0][0] as unknown as { inputs: { cu: number }; result: { designThicknessMm: number } };
        expect(material.inputs.cu).toBe(40);
        expect(material.result.designThicknessMm).toBe(875);
      });

      it("refuses a revision that is not fully signed", async () => {
        const { customer, designer, checker, approver } = await team();
        const designId = await design(customer);
        const rev = await firstRevision(customer, designId);
        expect(await code(issueRevision(t.db, approver, { designId }, render))).toBe("PRECONDITION_FAILED");
        await sign(designer, designId, rev, "designer");
        await sign(checker, designId, rev, "checker");
        expect(await code(issueRevision(t.db, approver, { designId }, render))).toBe("PRECONDITION_FAILED");
        expect(render).not.toHaveBeenCalled();
      });

      it("refuses a design with no revision", async () => {
        const { customer, approver } = await team();
        expect(await code(issueRevision(t.db, approver, { designId: await design(customer) }, render))).toBe("PRECONDITION_FAILED");
      });

      it.each(["pending", "refunded", "part_refunded", "disputed", "dispute_lost"])("refuses when payment is %s", async status => {
        const { approver, designId } = await approved();
        await t.db.update(designs).set({ paymentStatus: status }).where(eq(designs.id, designId));
        expect(await code(issueRevision(t.db, approver, { designId }, render))).toBe("PRECONDITION_FAILED");
        expect(await count(issuedDocuments)).toBe(0);
      });

      it("only the approver who signed can issue", async () => {
        const { admin, designer, checker, designId } = await approved();
        for (const who of [admin, designer, checker]) {
          expect(await code(issueRevision(t.db, who, { designId }, render)), who.name).toBe("PRECONDITION_FAILED");
        }
        expect(await count(issuedDocuments)).toBe(0);
      });

      it("refuses once a new revision has superseded the approved one", async () => {
        const { designer, approver, designId } = await approved();
        await createRevision(t.db, designer, { designId, rawInputs: VALID_B, reason: "revised", requireDesignerGrant: true });
        expect(await code(issueRevision(t.db, approver, { designId }, render))).toBe("PRECONDITION_FAILED");
      });

      it("refuses if a signer's grant has been revoked since they signed", async () => {
        const { admin, checker, approver, designId } = await approved();
        const [g] = await t.db.select().from(engineerGrants).where(eq(engineerGrants.userId, checker.id));
        await revokeEngineeringGrant(t.db, admin, { grantId: g.id, reason: "Competence withdrawn" });
        expect(await code(issueRevision(t.db, approver, { designId }, render))).toBe("PRECONDITION_FAILED");
      });

      it("refuses a revision altered after it was signed", async () => {
        const { approver, designId, rev } = await approved();
        await t.pool.query("UPDATE design_revisions SET canonicalInputs = REPLACE(canonicalInputs, '\"cu\":40', '\"cu\":80') WHERE id = ?", [rev.id]);
        expect(await code(issueRevision(t.db, approver, { designId }, render))).toBe("INTERNAL_SERVER_ERROR");
        expect(render).not.toHaveBeenCalled();
      });

      it("issues once per revision, even when asked five times at once", async () => {
        const { approver, designId } = await approved();
        const results = await Promise.all([1, 2, 3, 4, 5].map(() => code(issueRevision(t.db, approver, { designId }, render))));
        expect(results.filter(r => r === "ok")).toHaveLength(1);
        expect(await count(issuedDocuments)).toBe(1);
      });

      it("a download is the stored bytes, for the owner or an admin only", async () => {
        const { admin, customer, checker, approver, designId } = await approved();
        await issueRevision(t.db, approver, { designId }, render);
        render.mockClear();

        const got = await downloadIssuedDocument(t.db, customer, { designId });
        expect(got.bytes.equals(SYNTHETIC_BYTES)).toBe(true);
        expect((await downloadIssuedDocument(t.db, admin, { designId })).bytes.equals(SYNTHETIC_BYTES)).toBe(true);
        expect(await code(downloadIssuedDocument(t.db, checker, { designId }))).toBe("NOT_FOUND");
        expect(await code(downloadIssuedDocument(t.db, await person("Stranger"), { designId }))).toBe("NOT_FOUND");
        expect(render).not.toHaveBeenCalled(); // nothing is ever re-rendered
        expect((await actions()).filter(a => a === "document.downloaded")).toHaveLength(2);
      });

      it("refuses to serve stored bytes that no longer match their hash, and records it", async () => {
        const { customer, approver, designId } = await approved();
        await issueRevision(t.db, approver, { designId }, render);
        await t.pool.query("UPDATE issued_documents SET content = ? WHERE designId = ?", [Buffer.from("%PDF-ALTERED"), designId]);
        expect(await code(downloadIssuedDocument(t.db, customer, { designId }))).toBe("INTERNAL_SERVER_ERROR");
        expect(await actions()).toContain("document.integrity_failed");
      });

      it("stops serving a document once the design is revised or the payment reversed", async () => {
        const { customer, designer, approver, designId } = await approved();
        await issueRevision(t.db, approver, { designId }, render);

        await t.db.update(designs).set({ paymentStatus: "refunded" }).where(eq(designs.id, designId));
        expect(await code(downloadIssuedDocument(t.db, customer, { designId }))).toBe("PRECONDITION_FAILED");
        await t.db.update(designs).set({ paymentStatus: "completed" }).where(eq(designs.id, designId));

        await createRevision(t.db, designer, { designId, rawInputs: VALID_B, reason: "revised after issue", requireDesignerGrant: true });
        expect(await code(downloadIssuedDocument(t.db, customer, { designId }))).toBe("NOT_FOUND");
        expect(await currentIssuedDocument(t.db, designId)).toBeUndefined();
        expect(await count(issuedDocuments)).toBe(1); // the superseded document is kept as evidence
      });
    });
  });

  // ── payments ─────────────────────────────────────────────────────────
  describe("Stripe events", () => {
    let k = 0;
    const evt = (type: string, object: Record<string, unknown>, id?: string) => ({ id: id ?? `evt_synthetic_${++k}`, object: "event", type, data: { object } }) as unknown as Stripe.Event;

    async function pending() {
      const customer = await person("Cal");
      const designId = await design(customer, { paymentStatus: "pending", stripePaymentIntentId: null });
      const d = await designRow(designId);
      const session = (over: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) => ({
        id: d.stripeSessionId,
        object: "checkout.session",
        mode: "payment",
        payment_status: "paid",
        payment_intent: `pi_for_${designId}`,
        amount_subtotal: 29999,
        amount_total: 29999,
        currency: "gbp",
        customer: "cus_synthetic",
        customer_details: { email: "buyer@example.test" },
        metadata: { purchase_type: "design", design_id: String(designId), certificate_ref: d.certificateRef, user_id: String(customer.id), ...meta },
        ...over,
      });
      return { customer, designId, session };
    }

    it("a bound, paid checkout marks the design paid, and nothing more", async () => {
      const { customer, designId, session } = await pending();
      const out = await processStripeEvent(t.db, evt("checkout.session.completed", session()));
      expect(out.outcome).toBe("applied");
      const d = await designRow(designId);
      expect(d).toMatchObject({ paymentStatus: "completed", stripePaymentIntentId: `pi_for_${designId}`, customerEmail: "buyer@example.test", certificateIssued: false });
      expect((await t.db.select().from(users).where(eq(users.id, customer.id)))[0].stripeCustomerId).toBe("cus_synthetic");
      expect(issueStateOf(d)).toBe("awaiting_review");
      expect(await count(revisionSignoffs)).toBe(0);
      expect(await count(issuedDocuments)).toBe(0);
      expect(await actions()).toEqual(["payment.applied"]);
      const [row] = await t.db.select().from(paymentEvents);
      expect(row).toMatchObject({ outcome: "applied", designId, amount: 29999, currency: "gbp" });
    });

    it("the same event delivered again changes nothing", async () => {
      const { designId, session } = await pending();
      const e = evt("checkout.session.completed", session());
      expect((await processStripeEvent(t.db, e)).outcome).toBe("applied");
      const before = await designRow(designId);
      expect((await processStripeEvent(t.db, e)).outcome).toBe("duplicate");
      expect(await designRow(designId)).toEqual(before);
      expect(await count(paymentEvents)).toBe(1);
      expect(await actions()).toEqual(["payment.applied"]);
    });

    it("the same event delivered six times at once is applied exactly once", async () => {
      const { session } = await pending();
      const e = evt("checkout.session.completed", session());
      const outcomes = (await Promise.all(Array.from({ length: 6 }, () => processStripeEvent(t.db, e)))).map(o => o.outcome);
      expect(outcomes.filter(o => o === "applied")).toHaveLength(1);
      expect(outcomes.filter(o => o === "duplicate")).toHaveLength(5);
      expect(await count(paymentEvents)).toBe(1);
      expect(await actions()).toEqual(["payment.applied"]);
    });

    it("a second, different event for a design already paid is recorded and ignored", async () => {
      const { session } = await pending();
      await processStripeEvent(t.db, evt("checkout.session.completed", session()));
      const out = await processStripeEvent(t.db, evt("checkout.session.async_payment_succeeded", session()));
      expect(out.outcome).toBe("ignored");
      expect(await count(paymentEvents)).toBe(2);
    });

    it("a promotion code may reduce the total, down to nothing", async () => {
      const a = await pending();
      expect((await processStripeEvent(t.db, evt("checkout.session.completed", a.session({ amount_total: 14999 })))).outcome).toBe("applied");
      const b = await pending();
      expect((await processStripeEvent(t.db, evt("checkout.session.completed", b.session({ amount_total: 0, payment_status: "no_payment_required", payment_intent: null })))).outcome).toBe("applied");
      expect((await designRow(b.designId)).paymentStatus).toBe("completed");
    });

    describe("a paid session that is not bound to the design does not mark it paid", () => {
      const cases: [string, Record<string, unknown>, Record<string, unknown>][] = [
        ["a lower list price", { amount_subtotal: 100, amount_total: 100 }, {}],
        ["a higher total than the price", { amount_total: 30000 }, {}],
        ["a negative total", { amount_total: -1 }, {}],
        ["no total", { amount_total: null }, {}],
        ["another currency", { currency: "usd" }, {}],
        ["a subscription, not a payment", { mode: "subscription" }, {}],
        ["another design's id", {}, { design_id: "999999" }],
        ["another reference", {}, { certificate_ref: "BRE470-2026-99999" }],
        ["another user", {}, { user_id: "999999" }],
        ["no payment required but a non-zero total", { payment_status: "no_payment_required" }, {}],
      ];
      it.each(cases)("%s", async (_name, over, meta) => {
        const { designId, session } = await pending();
        const out = await processStripeEvent(t.db, evt("checkout.session.completed", session(over, meta)));
        expect(out.outcome).toBe("mismatch");
        expect(out.notify?.title).toMatch(/not applied/i);
        expect((await designRow(designId)).paymentStatus).toBe("pending");
        expect(await actions()).toEqual(["payment.mismatch"]);
        expect((await t.db.select().from(paymentEvents))[0].outcome).toBe("mismatch");
      });

      it("a session id this application never created", async () => {
        const { designId, session } = await pending();
        const out = await processStripeEvent(t.db, evt("checkout.session.completed", session({ id: "cs_someone_elses" })));
        expect(out.outcome).toBe("mismatch");
        expect((await designRow(designId)).paymentStatus).toBe("pending");
      });
    });

    it("an unpaid or foreign session is recorded and ignored", async () => {
      const { designId, session } = await pending();
      expect((await processStripeEvent(t.db, evt("checkout.session.completed", session({ payment_status: "unpaid" })))).outcome).toBe("ignored");
      expect((await processStripeEvent(t.db, evt("checkout.session.completed", session({}, { purchase_type: "something_else" })))).outcome).toBe("ignored");
      expect((await processStripeEvent(t.db, evt("checkout.session.expired", session()))).outcome).toBe("ignored");
      expect((await processStripeEvent(t.db, evt("payment_intent.succeeded", { id: "pi_x", amount: 29999 }))).outcome).toBe("ignored");
      expect((await designRow(designId)).paymentStatus).toBe("pending");
      expect(await count(paymentEvents)).toBe(4);
      expect(await count(auditEvents)).toBe(0);
    });

    describe("refunds and disputes reverse the paid state", () => {
      async function paid() {
        const p = await pending();
        await processStripeEvent(t.db, evt("checkout.session.completed", p.session()));
        return { ...p, pi: `pi_for_${p.designId}` };
      }
      const status = async (id: number) => (await designRow(id)).paymentStatus;

      it("a full refund", async () => {
        const { designId, pi } = await paid();
        const out = await processStripeEvent(t.db, evt("charge.refunded", { id: "ch_1", payment_intent: pi, amount_refunded: 29999, refunded: true, currency: "gbp" }));
        expect(out.outcome).toBe("applied");
        expect(await status(designId)).toBe("refunded");
        expect(issueStateOf(await designRow(designId))).toBe("payment_reversed");
        expect(await actions()).toEqual(["payment.applied", "payment.refunded"]);
      });

      it("a partial refund", async () => {
        const { designId, pi } = await paid();
        await processStripeEvent(t.db, evt("charge.refunded", { id: "ch_1", payment_intent: pi, amount_refunded: 5000, refunded: false, currency: "gbp" }));
        expect(await status(designId)).toBe("part_refunded");
        expect(issueStateOf(await designRow(designId))).toBe("payment_reversed");
      });

      it("a dispute, then won: paid again", async () => {
        const { designId, pi } = await paid();
        await processStripeEvent(t.db, evt("charge.dispute.created", { id: "dp_1", payment_intent: pi, amount: 29999, currency: "gbp", status: "needs_response" }));
        expect(await status(designId)).toBe("disputed");
        await processStripeEvent(t.db, evt("charge.dispute.closed", { id: "dp_1", payment_intent: pi, amount: 29999, currency: "gbp", status: "won" }));
        expect(await status(designId)).toBe("completed");
      });

      it("a dispute, then lost: stays reversed", async () => {
        const { designId, pi } = await paid();
        await processStripeEvent(t.db, evt("charge.dispute.created", { id: "dp_1", payment_intent: pi, amount: 29999, currency: "gbp", status: "needs_response" }));
        await processStripeEvent(t.db, evt("charge.dispute.closed", { id: "dp_1", payment_intent: pi, amount: 29999, currency: "gbp", status: "lost" }));
        expect(await status(designId)).toBe("dispute_lost");
      });

      it("winning a dispute does not undo a refund made meanwhile", async () => {
        const { designId, pi } = await paid();
        await processStripeEvent(t.db, evt("charge.dispute.created", { id: "dp_1", payment_intent: pi, status: "needs_response" }));
        await processStripeEvent(t.db, evt("charge.refunded", { id: "ch_1", payment_intent: pi, amount_refunded: 29999, refunded: true }));
        const out = await processStripeEvent(t.db, evt("charge.dispute.closed", { id: "dp_1", payment_intent: pi, status: "won" }));
        expect(out.outcome).toBe("ignored");
        expect(await status(designId)).toBe("refunded");
      });

      it("a refund for a payment this application does not know is recorded and ignored", async () => {
        const out = await processStripeEvent(t.db, evt("charge.refunded", { id: "ch_9", payment_intent: "pi_unknown", amount_refunded: 1, refunded: true }));
        expect(out.outcome).toBe("ignored");
        expect(await count(paymentEvents)).toBe(1);
      });
    });

    it("a CPD payment is bound to its booking in the same way", async () => {
      const [res] = await t.db.insert(cpdRequests).values({ contactName: "C", companyName: "Co", email: "c@example.test", stripeSessionId: "cs_cpd_1" });
      const id = Number((res as { insertId: number }).insertId);
      const cpdSession = (over = {}) => ({ id: "cs_cpd_1", mode: "payment", payment_status: "paid", payment_intent: "pi_cpd_1", amount_subtotal: 1999, amount_total: 1999, currency: "gbp", metadata: { purchase_type: "cpd" }, ...over });
      const status = async () => (await t.db.select().from(cpdRequests).where(eq(cpdRequests.id, id)))[0].paymentStatus;

      expect((await processStripeEvent(t.db, evt("checkout.session.completed", cpdSession({ amount_subtotal: 1 })))).outcome).toBe("mismatch");
      expect(await status()).toBe("pending");
      expect((await processStripeEvent(t.db, evt("checkout.session.completed", cpdSession()))).outcome).toBe("applied");
      expect(await status()).toBe("completed");
      expect(await count(designs)).toBe(0);
    });

    describe("through the real webhook route, signed, over HTTP", () => {
      const SECRET = "whsec_synthetic_test_secret";
      const signer = new Stripe("sk_test_signing_only");
      let server: Server;
      let url: string;
      const saved = { ...process.env };

      beforeEach(async () => {
        process.env.STRIPE_SECRET_KEY = "sk_test_x";
        process.env.STRIPE_WEBHOOK_SECRET = SECRET;
        const app = express();
        registerStripeWebhook(app);
        server = await new Promise<Server>(resolve => {
          const s = app.listen(0, "127.0.0.1", () => resolve(s));
        });
        url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/stripe/webhook`;
      });
      afterEach(async () => {
        await new Promise<void>(resolve => server.close(() => resolve()));
        process.env = { ...saved };
      });

      const post = async (payload: string, secret = SECRET) =>
        (await fetch(url, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": signer.webhooks.generateTestHeaderString({ payload, secret }) }, body: payload })).status;

      it("a signed event is applied once however many times it is delivered", async () => {
        const { designId, session } = await pending();
        const payload = JSON.stringify(evt("checkout.session.completed", session(), "evt_live_shape_0001"));
        expect(await post(payload)).toBe(200);
        expect(await post(payload)).toBe(200);
        expect(await post(payload)).toBe(200);
        expect((await designRow(designId)).paymentStatus).toBe("completed");
        expect(await count(paymentEvents)).toBe(1);
        expect(notifyOwner).toHaveBeenCalledTimes(1);
        expect(notifyOwner.mock.calls[0][0].title).toMatch(/awaiting engineering review/i);
      });

      it("an event signed with the wrong secret reaches nothing", async () => {
        const { designId, session } = await pending();
        expect(await post(JSON.stringify(evt("checkout.session.completed", session())), "whsec_wrong")).toBe(400);
        expect((await designRow(designId)).paymentStatus).toBe("pending");
        expect(await count(paymentEvents)).toBe(0);
      });

      it("a mismatched payment answers 200, tells the owner, and pays for nothing", async () => {
        const { designId, session } = await pending();
        expect(await post(JSON.stringify(evt("checkout.session.completed", session({ amount_subtotal: 1, amount_total: 1 }))))).toBe(200);
        expect((await designRow(designId)).paymentStatus).toBe("pending");
        expect(notifyOwner.mock.calls[0][0].title).toMatch(/not applied/i);
      });
    });
  });

  // ── API boundary ─────────────────────────────────────────────────────
  describe("API permissions", () => {
    const as = (user: Person | null) => appRouter.createCaller({ user: user as never, req: { headers: {} } as never, res: {} as never });
    const H = "a".repeat(64);
    const signInput = (designId: number) => ({ designId, revisionNo: 1, role: "designer" as const, decision: "accepted" as const, checkCategory: 1, inputHash: H, resultHash: H });

    it("nothing in the engineering API is available without signing in", async () => {
      const anon = as(null);
      const calls = [
        anon.engineering.myGrants(),
        anon.engineering.queue(),
        anon.engineering.revisions({ designId: 1 }),
        anon.engineering.createRevision({ designId: 1, calculationInputs: VALID, reason: "x" }),
        anon.engineering.sign(signInput(1)),
        anon.engineering.issue({ designId: 1 }),
        anon.engineering.audit.forDesign({ designId: 1 }),
        anon.design.download({ designId: 1 }),
      ];
      for (const c of calls) expect(await code(c)).toBe("UNAUTHORIZED");
      for (const c of [anon.engineering.grants.list(), anon.engineering.audit.verify(), anon.engineering.legacyCertificates(), anon.engineering.grants.record({ userId: 1, role: "designer", maxCategory: 1, competenceBasis: "A sufficiently stated basis", organisation: "X" })]) {
        expect(await code(c)).toBe("FORBIDDEN");
      }
    });

    it("an ordinary customer cannot read engineering records or manage grants", async () => {
      const { customer, designer } = await team();
      const designId = await design(customer);
      await firstRevision(customer, designId);
      const c = as(customer);
      expect(await c.engineering.myGrants()).toEqual([]);
      expect(await code(c.engineering.queue())).toBe("FORBIDDEN");
      expect(await code(c.engineering.revisions({ designId }))).toBe("FORBIDDEN");
      expect(await code(c.engineering.audit.forDesign({ designId }))).toBe("FORBIDDEN");
      expect(await code(c.engineering.grants.list())).toBe("FORBIDDEN");
      expect(await code(c.engineering.grants.record({ userId: customer.id, role: "approver", maxCategory: 3, competenceBasis: "I would like to approve things", organisation: "Me" }))).toBe("FORBIDDEN");
      expect(await code(c.engineering.audit.verify())).toBe("FORBIDDEN");
      expect(await code(c.engineering.legacyCertificates())).toBe("FORBIDDEN");
      expect(await as(designer).engineering.queue()).toHaveLength(1);
    });

    it("an admin can manage grants and read records, but being admin signs nothing", async () => {
      const { admin, customer } = await team();
      const designId = await design(customer);
      const rev = await firstRevision(customer, designId);
      const a = as(admin);
      expect(await a.engineering.myGrants()).toEqual([]);
      expect(await a.engineering.grants.list()).toHaveLength(3);
      expect((await a.engineering.audit.verify()).ok).toBe(true);
      expect(await code(a.engineering.sign({ ...signInput(designId), inputHash: rev.inputHash, resultHash: rev.resultHash }))).toBe("FORBIDDEN");
      expect(await code(a.engineering.grants.record({ userId: admin.id, role: "approver", maxCategory: 3, competenceBasis: "Granting this to myself", organisation: "Me" }))).toBe("FORBIDDEN");
      expect(await count(revisionSignoffs)).toBe(0);
    });

    it("malformed hashes and categories are rejected before anything is looked up", async () => {
      const { designer } = await team();
      const d = as(designer);
      expect(await code(d.engineering.sign({ ...signInput(1), inputHash: "not-a-hash" }))).toBe("BAD_REQUEST");
      expect(await code(d.engineering.sign({ ...signInput(1), checkCategory: 7 }))).toBe("BAD_REQUEST");
      expect(await code(d.engineering.sign({ ...signInput(1), role: "admin" as never }))).toBe("BAD_REQUEST");
    });

    it("there is nothing to download for a design that has not been issued", async () => {
      const { customer, designId } = await approved();
      expect(await code(as(customer).design.download({ designId }))).toBe("NOT_FOUND");
      const got = await as(customer).design.get({ designId });
      expect(got.issueState).toBe("awaiting_review");
      expect(got.issuedDocument).toBeNull();
    });
  });

  // ── legacy certificates ──────────────────────────────────────────────
  describe("certificates generated before the containment", () => {
    it("are reported as unverified, with today's screen as triage, and are not changed", async () => {
      const customer = await person("Cal");
      const issuedAt = new Date("2026-06-01T10:00:00.000Z");
      const good = await design(customer, { certificateIssued: true, certificateIssuedAt: issuedAt, calculationInputs: VALID, calculationResult: { designThicknessMm: 875 }, packEmailStatus: "sent" });
      const bad = await design(customer, { certificateIssued: true, certificateIssuedAt: issuedAt, calculationInputs: OUT_OF_SCOPE, calculationResult: { designThicknessMm: 1175, status: "pass" }, packEmailStatus: "sent" });
      const tampered = await design(customer, { certificateIssued: true, certificateIssuedAt: issuedAt, calculationInputs: VALID, calculationResult: { designThicknessMm: 300 } });
      const unreadable = await design(customer, { certificateIssued: true, certificateIssuedAt: issuedAt, calculationInputs: null, calculationResult: null });
      await design(customer); // paid after the containment: not a legacy record

      const [before] = await t.pool.query("SELECT * FROM designs ORDER BY id");
      const report = await listLegacyCertificates(t.db);
      const [after] = await t.pool.query("SELECT * FROM designs ORDER BY id");
      expect(after).toEqual(before);
      expect(await count(auditEvents)).toBe(0);

      const by = (id: number) => report.find(r => r.designId === id)!;
      expect(report).toHaveLength(4);
      expect(report.every(r => r.status === "legacy_unverified")).toBe(true);
      expect(by(good)).toMatchObject({ screenToday: "in_scope", storedThicknessMm: 875, thicknessTodayMm: 875, thicknessDiffers: false });
      expect(by(bad)).toMatchObject({ screenToday: "refused", storedThicknessMm: 1175, thicknessTodayMm: null });
      expect(by(bad).screenReasons.join(" ")).toMatch(/platform material/i);
      expect(by(tampered)).toMatchObject({ screenToday: "in_scope", storedThicknessMm: 300, thicknessTodayMm: 875, thicknessDiffers: true });
      expect(by(unreadable)).toMatchObject({ screenToday: "inputs_unreadable", storedInputHash: null });

      // A legacy record is never reported to its owner as issued.
      for (const id of [good, bad, tampered, unreadable]) expect(issueStateOf(await designRow(id))).toBe("legacy_unverified");
    });
  });
});
