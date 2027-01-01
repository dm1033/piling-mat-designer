import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import Stripe from "stripe";
import { createApp } from "./_core/http";
import { PRODUCT, formatPrice } from "./products";
import * as db from "./db";

vi.mock("./db", async importOriginal => ({
  ...(await importOriginal<typeof import("./db")>()),
  markDesignPaid: vi.fn(),
  getDesignBySessionId: vi.fn(),
  markCpdPaid: vi.fn(),
  getCpdRequestById: vi.fn(),
}));
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn(async () => true),
}));
const secret = "whsec_" + randomBytes(20).toString("hex");
const stripe = new Stripe("sk_test_" + randomBytes(12).toString("hex"));
const row = {
  id: 12,
  userId: 3,
  certificateRef: "BRE470-test",
  paymentStatus: "pending",
  stripeSessionId: "cs_test_session",
  currency: "gbp",
  amountPence: 30000,
};
const session = {
  id: row.stripeSessionId,
  payment_status: "paid",
  payment_intent: "pi_fixture",
  status: "complete",
  mode: "payment",
  currency: "gbp",
  amount_subtotal: 30000,
  amount_total: 30000,
  customer_details: { email: "buyer@example.test" },
  livemode: false,
  client_reference_id: "3",
  metadata: {
    purchase_type: "design",
    design_id: "12",
    user_id: "3",
    certificate_ref: row.certificateRef,
  },
};

const server = createServer(createApp());
beforeAll(async () => {
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
});
afterAll(() => {
  server.close();
});
beforeEach(() => {
  vi.stubEnv("STRIPE_MODE", "test");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_" + randomBytes(12).toString("hex"));
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  vi.mocked(db.getDesignBySessionId).mockResolvedValue({ ...row } as any);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

async function post(
  overrides = {},
  signature?: string,
  type = "checkout.session.completed",
  live = false
) {
  const payload = JSON.stringify({
    id: "evt_test_fixture",
    type,
    livemode: live,
    data: { object: { ...session, ...overrides } },
  });
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const res = await fetch(
    "http://127.0.0.1:" +
      (server.address() as AddressInfo).port +
      "/api/stripe/webhook",
    {
      method: "POST",
      body: payload,
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": signature ?? header,
      },
    }
  );
  return res.status;
}

describe("Checkout webhook on the real raw-body route", () => {
  it("prices a design in GBP pence", () => {
    expect(PRODUCT.priceGBP).toBe(30000);
    expect(PRODUCT.currency).toBe("gbp");
    expect(formatPrice(30000)).toBe("£300.00");
    expect(formatPrice(0)).toBe("£0.00");
  });
  it("fails closed if the secret is missing", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect(await post()).toBe(503);
    expect(db.markDesignPaid).not.toHaveBeenCalled();
  });
  it.each(["", "bad signature"])(
    "refuses unsigned or corrupted requests (%s)",
    async signature => {
      expect(await post({}, signature)).toBe(400);
      expect(db.getDesignBySessionId).not.toHaveBeenCalled();
    }
  );
  it("refuses live events in a sandbox", async () => {
    expect(await post({}, undefined, undefined, true)).toBe(400);
    expect(await post({ livemode: true })).toBe(400);
    expect(db.markDesignPaid).not.toHaveBeenCalled();
  });
  it("records a confirmed payment once, including asynchronous settlement", async () => {
    expect(await post({ payment_status: "unpaid" })).toBe(200);
    expect(db.markDesignPaid).not.toHaveBeenCalled();
    expect(
      await post({}, undefined, "checkout.session.async_payment_succeeded")
    ).toBe(200);
    vi.mocked(db.getDesignBySessionId).mockResolvedValue({
      ...row,
      paymentStatus: "completed",
      stripePaymentIntentId: session.payment_intent,
    } as any);
    expect(await post()).toBe(200);
    expect(db.markDesignPaid).toHaveBeenCalledTimes(1);
    expect(db.markDesignPaid).toHaveBeenCalledWith(
      row,
      session.payment_intent,
      "buyer@example.test",
      30000
    );
  });
  it.each([
    { amount_total: 50 },
    { amount_subtotal: 29998 },
    { currency: "usd" },
    { client_reference_id: "4" },
    { payment_intent: null },
    { mode: "subscription" },
    { id: "cs_unknown" },
    { status: "open" },
    { metadata: { ...session.metadata, certificate_ref: "other" } },
    { metadata: { ...session.metadata, design_id: "3" } },
    { metadata: { ...session.metadata, user_id: "4" } },
    { customer_details: null },
  ])("does not settle mismatched or incomplete orders %o", async change => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect(await post(change)).toBe(500);
    expect(db.markDesignPaid).not.toHaveBeenCalled();
  });
  it("honours an old checkout only against that order's terms and amount", async () => {
    const legacy = { amount_subtotal: 29999, amount_total: 29999 };
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect(await post(legacy)).toBe(500);
    expect(db.markDesignPaid).not.toHaveBeenCalled();
    const previous = { ...row, amountPence: 29999, termsVersion: "2026-12-21" };
    vi.mocked(db.getDesignBySessionId).mockResolvedValue(previous as any);
    expect(await post(legacy)).toBe(200);
    expect(db.markDesignPaid).toHaveBeenCalledWith(
      previous,
      session.payment_intent,
      "buyer@example.test",
      29999
    );
  });
  it("ignores unrelated checkouts", async () => {
    expect(await post({ metadata: {} })).toBe(200);
    expect(db.markDesignPaid).not.toHaveBeenCalled();
  });
  it("records the actual charge after a Stripe discount", async () => {
    expect(
      await post({
        amount_total: 29000,
        total_details: { amount_discount: 1000 },
      })
    ).toBe(200);
    expect(db.markDesignPaid).toHaveBeenCalledWith(
      row,
      session.payment_intent,
      "buyer@example.test",
      29000
    );
  });
  it("keeps CPD and review purchases separate", async () => {
    vi.mocked(db.getCpdRequestById).mockResolvedValue({
      id: 9,
      stripeSessionId: session.id,
    } as any);
    expect(
      await post({
        metadata: { purchase_type: "cpd", cpd_request_id: "9" },
        amount_total: 1999,
        amount_subtotal: 1999,
      })
    ).toBe(200);
    expect(db.markCpdPaid).toHaveBeenCalledWith(
      session.id,
      session.payment_intent,
      1999
    );
    expect(db.markDesignPaid).not.toHaveBeenCalled();
  });
});
