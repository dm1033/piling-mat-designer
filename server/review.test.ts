import { stripeConfigured, paymentsConfigured, getStripe } from "./stripe";
import { describe, expect, it, vi } from "vitest";
import { canTransition, reviewStates, REVIEW_NOTICE } from "../shared/review";
import { appRouter } from "./routers";
import { messageFor } from "./email";
import type { Design } from "../drizzle/schema";

describe("review state machine", () => {
  const pairs = new Set([
    "DRAFT PAID_AWAITING_REVIEW",
    "PAID_AWAITING_REVIEW UNDER_REVIEW",
    "PAID_AWAITING_REVIEW REJECTED_REFUNDED",
    "UNDER_REVIEW QUERIED",
    "UNDER_REVIEW APPROVED",
    "UNDER_REVIEW REJECTED_REFUNDED",
    "QUERIED UNDER_REVIEW",
    "QUERIED REJECTED_REFUNDED",
    "APPROVED ISSUED",
    "APPROVED REJECTED_REFUNDED",
  ]);
  it.each(reviewStates)("checks every transition from %s", state => {
    for (const to of reviewStates)
      expect(canTransition(state, to)).toBe(pairs.has(state + " " + to));
  });

  it.each([
    null,
    { role: "user", openId: "owner" },
    { role: "admin", openId: "other" },
  ])("forbids review by %o", async user => {
    vi.stubEnv("OWNER_OPEN_ID", "owner");
    try {
      const caller = appRouter.createCaller({
        user,
        req: { headers: {} },
        res: {},
      } as any);
      await expect(caller.admin.designs()).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(
        caller.review.action({ action: "begin", designId: 1, version: 0 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("never describes payment as issue", () => {
    const row = {
      reviewState: "PAID_AWAITING_REVIEW",
      amountPence: 29999,
      customerEmail: "test@example.test",
      certificateRef: "BRE470-TEST",
    } as Design;
    const receipt = messageFor(row, "received");
    expect(receipt.text).toContain(REVIEW_NOTICE);
    expect(receipt.subject).toContain("under review");
    expect(receipt.text).toContain(row.certificateRef);
    expect(receipt).not.toHaveProperty("attachments");
    expect(() => messageFor(row, "issued")).toThrow();
  });
});

it("keeps reconciliation available when new live sales are paused", () => {
  // Constructed non-credential values, with no Stripe request.
  vi.stubEnv("STRIPE_MODE", "live");
  vi.stubEnv(
    "STRIPE_SECRET_KEY",
    ["sk", "live", crypto.randomUUID()].join("_")
  );
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + crypto.randomUUID());
  vi.stubEnv("LIVE_CHECKOUT_ENABLED", "");
  try {
    expect(stripeConfigured()).toBe(true);
    expect(paymentsConfigured()).toBe(false);
    expect(() => getStripe("checkout")).toThrow();
    vi.stubEnv("STRIPE_MODE", "test");
    expect(stripeConfigured()).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
});
