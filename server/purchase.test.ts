import { TERMS_VERSION } from "../shared/terms";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

/**
 * Tests for the design router procedures (per-design payment model).
 * Tests product info, design list, design count, and design get procedures.
 */

// Mock database functions
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  generateCertificateRef: vi.fn().mockReturnValue("BRE470-2026-00001"),
  linkSession: vi.fn(),
  createDesign: vi.fn().mockResolvedValue(1),
  createCpdRequest: vi.fn().mockResolvedValue(1),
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

// Mock Stripe
vi.mock("stripe", () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      checkout: {
        sessions: {
          create: vi.fn().mockResolvedValue({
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
process.env.STRIPE_MODE = "test";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_fixture";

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
  it("returns product info with £300.00 price", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.design.product();

    expect(result.name).toContain("BRE470");
    expect(result.priceGBP).toBe(30000);
    expect(result.priceFormatted).toBe("£300.00");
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
  it("returns preliminary results without a certificate", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.design.get({ designId: 1 });

    expect(result.certificateRef).toBe("BRE470-2026-00001");
    expect(result.watermark).toBe("PRELIMINARY — NOT FOR CONSTRUCTION");
    expect(result).not.toHaveProperty("certificate");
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

  it("creates a checkout session and returns URL", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.design.createCheckout({
      requestId: crypto.randomUUID(),
      termsVersion: TERMS_VERSION,
      startChoice: "business" as const,
      projectName: "Test Piling Project",
      siteLocation: "Cambridge",
      clientName: "Keller Group",
      calculationInputs: {
        subgradeType: "cohesive",
        cu: 40,
        slopePercent: 0,
        unusualLoading: false,
        phiPlatform: 40,
        gammaPlatform: 20,
        W: 0.7,
        L1: 3.6,
        L2: 3.1,
        q1k: 140,
        q2k: 190,
        useReinforcement: true,
        Tult: 30,
      },
      loadSource: "Existing regression fixture",
    });

    expect(result.checkoutUrl).toBeTruthy();
    expect(result.designId).toBe(1);
    expect(result.certificateRef).toBe("BRE470-2026-00001");
  });

  it("requires project name", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    await expect(
      caller.design.createCheckout({
        requestId: crypto.randomUUID(),
        termsVersion: TERMS_VERSION,
        startChoice: "business" as const,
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
        requestId: crypto.randomUUID(),
        termsVersion: TERMS_VERSION,
        startChoice: "business" as const,
        projectName: "Test",
        calculationInputs: {},
        calculationResult: {},
      })
    ).rejects.toThrow();
  });
});

describe("the checkout server runs the shared intake check", () => {
  const calculationInputs = {
    subgradeType: "cohesive" as const,
    cu: 40,
    slopePercent: 0,
    unusualLoading: false,
    phiPlatform: 40,
    gammaPlatform: 20,
    W: 0.7,
    L1: 3.6,
    L2: 3.1,
    q1k: 140,
    q2k: 190,
    useReinforcement: true,
    Tult: 30,
  };
  it.each([undefined, "disabled", "live"])(
    "keeps checkout closed without creating records when sales are paused (mode %s)",
    async mode => {
      const { createDesign, createCpdRequest } = await import("./db");
      const { default: Stripe } = await import("stripe");
      vi.clearAllMocks();
      vi.stubEnv("STRIPE_MODE", mode);
      vi.stubEnv("LIVE_CHECKOUT_ENABLED", "0");
      // Simulate retained provider settings without connecting to Stripe.
      vi.stubEnv(
        "STRIPE_SECRET_KEY",
        ["sk", "live", crypto.randomUUID()].join("_")
      );
      vi.stubEnv("OWNER_OPEN_ID", "owner");
      vi.stubEnv("REVIEWER_NAME", "David Miller");
      vi.stubEnv("OWNER_EMAIL", "owner@example.test");
      vi.stubEnv("SMTP_HOST", "mail.example.test");
      vi.stubEnv("SMTP_USER", "fixture");
      vi.stubEnv("SMTP_PASS", "fixture");
      try {
        const caller = appRouter.createCaller(createAuthContext());
        const guest = appRouter.createCaller(createPublicContext());
        await expect(
          caller.design.createCheckout({
            requestId: crypto.randomUUID(),
            termsVersion: TERMS_VERSION,
            startChoice: "business",
            projectName: "Fixture",
            loadSource: "Existing regression fixture",
            calculationInputs,
          })
        ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
        await expect(
          guest.cpd.submit({
            contactName: "Fixture",
            companyName: "Example",
            email: "visitor@example.test",
            format: "online",
          })
        ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
        expect(createDesign).not.toHaveBeenCalled();
        expect(createCpdRequest).not.toHaveBeenCalled();
        expect(Stripe).not.toHaveBeenCalled();
        expect((await guest.design.product()).available).toBe(false);
        expect((await guest.cpd.product()).available).toBe(false);
      } finally {
        vi.unstubAllEnvs();
      }
    }
  );
  it.each([
    { cu: 19.99 },
    { slopePercent: 10.01 },
    { unusualLoading: true },
    { q1k: 0 },
    { Tult: undefined },
  ])(
    "refuses %o before creating a draft or contacting Checkout",
    async fields => {
      const caller = appRouter.createCaller(createAuthContext());
      const { createDesign } = await import("./db");
      vi.clearAllMocks();
      await expect(
        caller.design.createCheckout({
          requestId: crypto.randomUUID(),
          termsVersion: TERMS_VERSION,
          startChoice: "business" as const,
          projectName: "Fixture",
          loadSource: "Existing regression fixture",
          calculationInputs: { ...calculationInputs, ...fields },
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(createDesign).not.toHaveBeenCalled();
    }
  );
  it.each([
    { termsVersion: undefined },
    { termsVersion: "expired" },
    { startChoice: undefined },
    { startChoice: "yes" },
  ])(
    "requires explicit current terms and a valid service choice, rejecting %o",
    async fields => {
      const caller = appRouter.createCaller(createAuthContext());
      const { createDesign } = await import("./db");
      vi.clearAllMocks();
      await expect(
        caller.design.createCheckout({
          requestId: crypto.randomUUID(),
          termsVersion: TERMS_VERSION,
          startChoice: "business",
          projectName: "Fixture",
          loadSource: "Existing regression fixture",
          calculationInputs,
          ...fields,
        } as any)
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(createDesign).not.toHaveBeenCalled();
    }
  );
  it("records the catalogue revision and flags manual edits to geometry", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const { createDesign } = await import("./db");
    await caller.design.createCheckout({
      requestId: crypto.randomUUID(),
      termsVersion: TERMS_VERSION,
      startChoice: "business" as const,
      projectName: "Fixture",
      loadSource: "Existing regression fixture",
      calculationInputs,
      rigId: "lb36",
    });
    expect(createDesign).toHaveBeenCalledWith(
      expect.objectContaining({
        rigSource: expect.stringMatching(
          /11b6af5.*2026-03-31.*unverified.*customer edited/
        ),
      })
    );
  });
});
