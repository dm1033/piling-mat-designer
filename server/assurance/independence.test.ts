import { describe, expect, it } from "vitest";
import { maySign, reviewStateOf, type GrantView, type SignoffView, type SigningContext } from "./independence";

const H1 = "a".repeat(64);
const H2 = "b".repeat(64);

const grant = (over: Partial<GrantView> = {}): GrantView => ({
  id: 1, userId: 10, role: "designer", maxCategory: 2, organisation: "TWC Ltd", revokedAt: null, ...over,
});

const signed = (over: Partial<SignoffView> = {}): SignoffView => ({
  role: "designer", decision: "accepted", userId: 10, organisation: "TWC Ltd", checkCategory: 1, inputHash: H1, resultHash: H2, ...over,
});

const ctx = (over: Partial<SigningContext> = {}, signoffs: SignoffView[] = []): SigningContext => ({
  role: "designer", decision: "accepted", signerUserId: 10, grant: grant(), checkCategory: 1,
  inputHash: H1, resultHash: H2,
  revision: { isCurrent: true, inputHash: H1, resultHash: H2, signoffs },
  involvedInDesign: [10],
  ...over,
});

const checkerCtx = (over: Partial<SigningContext> = {}, signoffs: SignoffView[] = [signed()]) =>
  ctx({ role: "checker", signerUserId: 20, grant: grant({ id: 2, userId: 20, role: "checker" }), ...over }, signoffs);

const approverCtx = (over: Partial<SigningContext> = {}, signoffs?: SignoffView[]) =>
  ctx(
    { role: "approver", signerUserId: 30, grant: grant({ id: 3, userId: 30, role: "approver" }), ...over },
    signoffs ?? [signed(), signed({ role: "checker", userId: 20 })],
  );

const code = (c: SigningContext) => { const v = maySign(c); return v.ok ? "ok" : v.code; };

describe("a grant is required, and it must be the signer's own, live, and cover the category", () => {
  it("accepts a designer with a live grant", () => expect(code(ctx())).toBe("ok"));
  it("refuses someone with no grant", () => expect(code(ctx({ grant: undefined }))).toBe("no_grant"));
  it("refuses a grant held by someone else", () => expect(code(ctx({ grant: grant({ userId: 99 }) }))).toBe("grant_wrong_holder"));
  it("refuses a grant for another role", () => expect(code(ctx({ grant: grant({ role: "checker" }) }))).toBe("grant_wrong_holder"));
  it("refuses a revoked grant", () => expect(code(ctx({ grant: grant({ revokedAt: "2026-01-01T00:00:00.000Z" }) }))).toBe("grant_revoked"));
  it("refuses a category above the grant", () => expect(code(ctx({ checkCategory: 3 }))).toBe("category_above_grant"));
  it.each([-1, 4, 1.5, NaN])("refuses category %s", c => expect(code(ctx({ checkCategory: c }))).toBe("category_invalid"));
});

describe("only the current revision's exact content can be signed, once per role", () => {
  it("refuses a superseded revision", () => {
    expect(code(ctx({ revision: { isCurrent: false, inputHash: H1, resultHash: H2, signoffs: [] } }))).toBe("revision_superseded");
  });
  it("refuses when the stated input hash is not the revision's", () => expect(code(ctx({ inputHash: H2 }))).toBe("hash_mismatch"));
  it("refuses when the stated result hash is not the revision's", () => expect(code(ctx({ resultHash: H1 }))).toBe("hash_mismatch"));
  it("refuses a second decision in the same role", () => expect(code(ctx({}, [signed()]))).toBe("already_decided"));
  it("refuses anything after a rejection", () => {
    expect(code(checkerCtx({}, [signed({ decision: "rejected" })]))).toBe("revision_rejected");
  });
});

describe("sequence: designer, then checker, then approver", () => {
  it("refuses a checker before the designer", () => expect(code(checkerCtx({}, []))).toBe("out_of_sequence"));
  it("refuses an approver before the checker", () => expect(code(approverCtx({}, [signed()]))).toBe("out_of_sequence"));
  it("refuses an approver before the designer", () => expect(code(approverCtx({}, []))).toBe("out_of_sequence"));
  it("accepts each in turn", () => {
    expect(code(checkerCtx())).toBe("ok");
    expect(code(approverCtx())).toBe("ok");
  });
  it("refuses a checker who restates a different category from the designer's", () => {
    expect(code(checkerCtx({ checkCategory: 2 }))).toBe("category_changed");
  });
});

describe("independence tightens with the check category", () => {
  it("never lets the designer check their own design, in any category", () => {
    for (const cat of [0, 1, 2, 3]) {
      const c = checkerCtx(
        { signerUserId: 10, grant: grant({ id: 2, userId: 10, role: "checker", maxCategory: 3 }), checkCategory: cat },
        [signed({ checkCategory: cat })],
      );
      expect(code(c), `category ${cat}`).toBe("not_independent");
    }
  });

  it("category 0 and 1: a colleague who worked on an earlier revision may check", () => {
    expect(code(checkerCtx({ involvedInDesign: [10, 20] }))).toBe("ok");
  });

  it("category 2: a colleague who worked on any revision may not check", () => {
    const c = checkerCtx({ checkCategory: 2, involvedInDesign: [10, 20] }, [signed({ checkCategory: 2 })]);
    expect(code(c)).toBe("not_independent");
  });

  it("category 2: an uninvolved colleague in the same organisation may check", () => {
    expect(code(checkerCtx({ checkCategory: 2 }, [signed({ checkCategory: 2 })]))).toBe("ok");
  });

  const cat3 = (organisation: string, designerOrg = "TWC Ltd") =>
    checkerCtx(
      { checkCategory: 3, grant: grant({ id: 2, userId: 20, role: "checker", maxCategory: 3, organisation }) },
      [signed({ checkCategory: 3, organisation: designerOrg })],
    );

  it("category 3: the same organisation may not check", () => expect(code(cat3("TWC Ltd"))).toBe("not_independent"));
  it("category 3: the same organisation written differently may not check", () => expect(code(cat3("  twc   ltd "))).toBe("not_independent"));
  it("category 3: an unstated organisation may not check", () => expect(code(cat3(" "))).toBe("not_independent"));
  it("category 3: an unstated designer organisation blocks the check", () => expect(code(cat3("Other Eng Ltd", ""))).toBe("not_independent"));
  it("category 3: another organisation may check", () => expect(code(cat3("Other Eng Ltd"))).toBe("ok"));

  it("the approver cannot be the designer", () => {
    expect(code(approverCtx({ signerUserId: 10, grant: grant({ id: 3, userId: 10, role: "approver" }) }))).toBe("not_independent");
  });
  it("the approver cannot be the checker", () => {
    expect(code(approverCtx({ signerUserId: 20, grant: grant({ id: 3, userId: 20, role: "approver" }) }))).toBe("not_independent");
  });
});

describe("admin status is not an input", () => {
  it("the signing context has no field for it", () => {
    expect(Object.keys(ctx())).not.toContain("isAdmin");
    expect(Object.keys(ctx())).not.toContain("userRole");
  });
});

describe("reviewStateOf", () => {
  it("walks designer, checker, approver", () => {
    expect(reviewStateOf([])).toBe("awaiting_designer");
    expect(reviewStateOf([signed()])).toBe("awaiting_checker");
    expect(reviewStateOf([signed(), signed({ role: "checker" })])).toBe("awaiting_approver");
    expect(reviewStateOf([signed(), signed({ role: "checker" }), signed({ role: "approver" })])).toBe("approved");
  });
  it("a rejection in any role is final for the revision", () => {
    expect(reviewStateOf([signed(), signed({ role: "checker", decision: "rejected" })])).toBe("rejected");
    expect(reviewStateOf([signed({ decision: "rejected" })])).toBe("rejected");
  });
  it("is not approved on an approver's signature alone", () => {
    expect(reviewStateOf([signed({ role: "approver" })])).toBe("awaiting_designer");
  });
});
