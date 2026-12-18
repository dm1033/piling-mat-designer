import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

/**
 * Tests for the design router procedures (per-design payment model).
 * Tests product info, design list, design count, and design get procedures.
 */

// Mock database functions
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  generateCertificateRef: vi.fn().mockResolvedValue("BRE470-2026-00001"),
  createDesign: vi.fn().mockResolvedValue(1),
  getUserDesigns: vi.fn().mockResolvedValue([
    {
      id: 1,
      certificateRef: "BRE470-2026-00001",
      projectName: "Test Project",
      siteLocation: "Cambridge",
      clientName: "Test Client",
      paymentStatus: "completed",
      certificateIssued: true,
      createdAt: new Date("2026-01-15"),
    },
  ]),
  getDesignById: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    certificateRef: "BRE470-2026-00001",
    projectName: "Test Project",
    siteLocation: "Cambridge",
    clientName: "Test Client",
    paymentStatus: "completed",
    certificateIssued: true,
    certificateIssuedAt: new Date("2026-01-15"),
    calculationInputs: { subgradeType: "cohesive", cu: 40 },
    calculationResult: { designThicknessMm: 600, status: "pass" },
    createdAt: new Date("2026-01-15"),
  }),
  countUserDesigns: vi.fn().mockResolvedValue(3),
  markDesignPaid: vi.fn().mockResolvedValue(undefined),
  updateUserStripeCustomerId: vi.fn().mockResolvedValue(undefined),
  upsertUser: vi.fn().mockResolvedValue(undefined),
  getUserByOpenId: vi.fn().mockResolvedValue(undefined),
}));

// The paid-checkout gate. The real one is closed while issuance is held, so the
// code behind it is reached here by opening a stand-in. The real value is
// asserted separately below.
const gate = vi.hoisted(() => ({ open: true }));
vi.mock("./issuance-hold", async importOriginal => {
  const actual = await importOriginal<typeof import("./issuance-hold")>();
  return { ...actual, isPaidDesignCheckoutOpen: () => gate.open };
});

// Revisions are written to a real database, which these tests do not have.
// What checkout asks to be recorded is asserted here; that it is recorded
// correctly is tested against a database in assurance/assurance.db.test.ts.
const createRevision = vi.hoisted(() => vi.fn().mockResolvedValue({ id: 1, revisionNo: 1 }));
vi.mock("./assurance/revisions", () => ({ createRevision, getRevisions: vi.fn(), signRevision: vi.fn() }));
vi.mock("./assurance/db", () => ({
  requireDb: vi.fn().mockResolvedValue({}),
  optionalDb: vi.fn().mockResolvedValue(undefined),
}));

const stripeSessionCreate = vi.hoisted(() => vi.fn());

// Mock Stripe
vi.mock("stripe", () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      checkout: {
        sessions: {
          create: stripeSessionCreate.mockResolvedValue({
            id: "cs_test_123",
            url: "https://checkout.stripe.com/test",
          }),
        },
      },
    })),
  };
});

// Set env for Stripe
process.env.STRIPE_SECRET_KEY = "sk_test_fake";

// Import after mocks
const { appRouter } = await import("./routers");

function createAuthContext(userId: number = 1): TrpcContext {
  return {
    req: {
      headers: { origin: "http://localhost:3000" },
    } as any,
    res: {
      clearCookie: vi.fn(),
    } as any,
    user: {
      id: userId,
      openId: "test-open-id",
      name: "Test User",
      email: "test@example.com",
      loginMethod: "email",
      role: "user",
      stripeCustomerId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
  };
}

function createPublicContext(): TrpcContext {
  return {
    req: { headers: {} } as any,
    res: { clearCookie: vi.fn() } as any,
    user: null,
  };
}

describe("design.product (public)", () => {
  it("returns product info with £299.99 price", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.design.product();

    expect(result.name).toContain("BRE470");
    expect(result.priceGBP).toBe(29999);
    expect(result.priceFormatted).toBe("£299.99");
  });

  it("returns certificate metadata with David Miller", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.design.product();

    expect(result.certificate.designer).toBe("David Miller");
    expect(result.certificate.title).toBe("Temporary Works Designer");
    expect(result.certificate.standard).toContain("BR 470");
  });
});

describe("design.list (protected)", () => {
  it("returns list of user designs", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.design.list();

    expect(result).toHaveLength(1);
    expect(result[0].certificateRef).toBe("BRE470-2026-00001");
    expect(result[0].projectName).toBe("Test Project");
    expect(result[0].paymentStatus).toBe("completed");
  });

  it("rejects unauthenticated users", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.design.list()).rejects.toThrow();
  });
});

describe("design.count (protected)", () => {
  it("returns count of paid designs", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.design.count();

    expect(result.count).toBe(3);
  });
});

describe("design.get (protected)", () => {
  it("returns full design with certificate data", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.design.get({ designId: 1 });

    expect(result.certificateRef).toBe("BRE470-2026-00001");
    expect(result.certificate.designer).toBe("David Miller");
    expect(result.calculationInputs).toBeTruthy();
    expect(result.calculationResult).toBeTruthy();
  });

  it("rejects unauthenticated users", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.design.get({ designId: 1 })).rejects.toThrow();
  });
});

describe("design.createCheckout (protected)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  beforeEach(() => {
    gate.open = true;
    stripeSessionCreate.mockResolvedValue({ id: "cs_test_123", url: "https://checkout.stripe.com/test" });
  });

  // A complete, in-scope design. Before the assurance containment this test
  // posted `{ subgradeType: "cohesive", cu: 40 }` with a hand-typed result of
  // 600 mm and the server stored both as given.
  const validInputs = {
    subgradeType: "cohesive" as const,
    cu: 40,
    phiPlatform: 40,
    gammaPlatform: 20,
    W: 0.7,
    L1: 3.6,
    L2: 3.1,
    q1k: 140,
    q2k: 190,
    useReinforcement: false,
  };

  it("creates a checkout session and returns URL", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.design.createCheckout({
      projectName: "Test Piling Project",
      siteLocation: "Cambridge",
      clientName: "Keller Group",
      calculationInputs: validInputs,
    });

    expect(result.checkoutUrl).toBeTruthy();
    expect(result.designId).toBe(1);
    expect(result.certificateRef).toBe("BRE470-2026-00001");
  });

  it("stores the server's own calculation, not the result the client sent", async () => {
    const db = await import("./db");
    const { calculateDesign } = await import("../client/src/lib/bre470-calc");
    const caller = appRouter.createCaller(createAuthContext());

    await caller.design.createCheckout({
      projectName: "Tampered result",
      calculationInputs: validInputs,
      // A client claiming a far thinner platform than the engine gives.
      calculationResult: { designThicknessMm: 100, status: "pass", platformMaterialAdequate: true },
    });

    const stored = vi.mocked(db.createDesign).mock.calls.at(-1)![0] as any;
    const expected = calculateDesign(validInputs);
    expect(stored.calculationResult.designThicknessMm).toBe(expected.designThicknessMm);
    expect(stored.calculationResult.designThicknessMm).not.toBe(100);
    expect(stored.calculationResult.steps.length).toBeGreaterThan(0);
  });

  it("records the submission as revision 1, from the server's validated inputs", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    createRevision.mockClear();
    await caller.design.createCheckout({
      projectName: "Revision one",
      calculationInputs: { ...validInputs, somethingExtra: "ignored" },
      calculationResult: { designThicknessMm: 100 },
    });

    expect(createRevision).toHaveBeenCalledTimes(1);
    const [, actor, input] = createRevision.mock.calls[0];
    expect(actor.id).toBe(1);
    expect(input).toMatchObject({ designId: 1, reason: "Submitted by customer", requireDesignerGrant: false });
    expect(input.rawInputs).toMatchObject(validInputs);
    expect(input.rawInputs).not.toHaveProperty("somethingExtra");
    expect(input).not.toHaveProperty("calculationResult");
  });

  it("rejects incomplete inputs instead of accepting whatever was posted", async () => {
    const db = await import("./db");
    const caller = appRouter.createCaller(createAuthContext());
    await expect(
      caller.design.createCheckout({
        projectName: "Incomplete",
        calculationInputs: { subgradeType: "cohesive", cu: 40 },
        calculationResult: { designThicknessMm: 600 },
      })
    ).rejects.toThrow();
    expect(vi.mocked(db.createDesign)).not.toHaveBeenCalled();
  });

  it("rejects non-finite and negative numbers", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    for (const bad of [{ q1k: -140 }, { W: 0 }, { cu: Number.NaN }, { L1: Number.POSITIVE_INFINITY }]) {
      await expect(
        caller.design.createCheckout({ projectName: "Bad number", calculationInputs: { ...validInputs, ...bad } })
      ).rejects.toThrow();
    }
  });

  it("will not open a checkout for a design whose platform material is inadequate", async () => {
    // The engine reports status "pass" for this case while its own material
    // check fails. Checkout must not proceed on that.
    const db = await import("./db");
    const { calculateDesign } = await import("../client/src/lib/bre470-calc");
    const inadequate = { ...validInputs, phiPlatform: 35, q1k: 200, q2k: 300 };
    const raw = calculateDesign(inadequate);
    expect(raw.status).toBe("pass");
    expect(raw.platformMaterialAdequate).toBe(false);

    const caller = appRouter.createCaller(createAuthContext());
    await expect(
      caller.design.createCheckout({ projectName: "Inadequate material", calculationInputs: inadequate })
    ).rejects.toThrow(/specialist engineering assessment/i);
    expect(vi.mocked(db.createDesign)).not.toHaveBeenCalled();
  });

  describe("while issuance is held", () => {
    it("the real gate is closed", async () => {
      const actual = await vi.importActual<typeof import("./issuance-hold")>("./issuance-hold");
      expect(actual.isPaidDesignCheckoutOpen()).toBe(false);
    });

    it("takes no payment for a pack that cannot be issued", async () => {
      gate.open = false;
      const db = await import("./db");
      const caller = appRouter.createCaller(createAuthContext());
      await expect(
        caller.design.createCheckout({ projectName: "Closed", calculationInputs: validInputs })
      ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      expect(stripeSessionCreate).not.toHaveBeenCalled();
      expect(vi.mocked(db.createDesign)).not.toHaveBeenCalled();
    });

    it("still reports a refused design as refused, not as checkout being closed", async () => {
      gate.open = false;
      const caller = appRouter.createCaller(createAuthContext());
      await expect(
        caller.design.createCheckout({
          projectName: "Refused",
          calculationInputs: { ...validInputs, phiPlatform: 35, q1k: 200, q2k: 300 },
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("tells the client whether checkout is open", async () => {
      const caller = appRouter.createCaller(createPublicContext());
      gate.open = false;
      expect((await caller.design.product()).checkoutOpen).toBe(false);
      gate.open = true;
      expect((await caller.design.product()).checkoutOpen).toBe(true);
    });
  });

  it("requires project name", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    await expect(
      caller.design.createCheckout({
        projectName: "",
        calculationInputs: {},
        calculationResult: {},
      })
    ).rejects.toThrow();
  });

  it("rejects unauthenticated users", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(
      caller.design.createCheckout({
        projectName: "Test",
        calculationInputs: {},
        calculationResult: {},
      })
    ).rejects.toThrow();
  });
});

describe("legacy pack routes", () => {
  // downloadPack and resendPack rebuilt a pack from whatever was in the
  // database for any paid design. They were removed outright rather than
  // left behind the issuance hold, so that lifting the hold cannot reopen them.
  it("are gone from the router", () => {
    const names = Object.keys((appRouter as any)._def.procedures);
    expect(names).toContain("design.createCheckout");
    for (const gone of ["design.downloadPack", "design.resendPack"]) {
      expect(names).not.toContain(gone);
    }
  });

  it("the webhook module no longer exports an auto-fulfilment function", async () => {
    const mod = await import("./stripe-webhook");
    expect(Object.keys(mod)).toEqual(["registerStripeWebhook"]);
  });
});
