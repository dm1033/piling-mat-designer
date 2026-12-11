/**
 * Tests for the Stripe webhook handler itself.
 *
 * These start a real Express app with the real route registered and post to
 * it over HTTP. Signatures are produced with Stripe's own signing code, so a
 * request is accepted or rejected for the reason it would be in production.
 * Only the database, the owner notification, the PDF renderer and the mailer
 * are replaced, so that the tests can assert what the handler asked of them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import Stripe from "stripe";
import type { AddressInfo } from "net";
import type { Server } from "http";

const db = vi.hoisted(() => ({
  markDesignPaid: vi.fn().mockResolvedValue(undefined),
  markCpdPaid: vi.fn().mockResolvedValue(undefined),
  updateUserStripeCustomerId: vi.fn().mockResolvedValue(undefined),
  getDesignBySessionId: vi.fn().mockResolvedValue(undefined),
  updateDesignPackDelivery: vi.fn().mockResolvedValue(undefined),
}));
const notifyOwner = vi.hoisted(() => vi.fn().mockResolvedValue(true));
const generateDesignPackPdf = vi.hoisted(() => vi.fn());
const sendDesignPackEmail = vi.hoisted(() => vi.fn());

vi.mock("./db", () => db);
vi.mock("./_core/notification", () => ({ notifyOwner }));
vi.mock("./pdf", () => ({ generateDesignPackPdf }));
vi.mock("./email", () => ({ sendDesignPackEmail, isEmailConfigured: () => true }));

const { registerStripeWebhook } = await import("./stripe-webhook");

const SECRET = "whsec_test_correct_secret";
const signer = new Stripe("sk_test_signing_only");

let server: Server | undefined;
const savedEnv = { ...process.env };

async function start(env: { key?: string; secret?: string }): Promise<string> {
  if (env.key === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = env.key;
  if (env.secret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = env.secret;

  const app = express();
  registerStripeWebhook(app);
  server = await new Promise<Server>(resolve => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/stripe/webhook`;
}

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: "cs_live_a1b2c3",
    object: "checkout.session",
    payment_status: "paid",
    payment_intent: "pi_3abc",
    amount_total: 29999,
    currency: "gbp",
    customer: "cus_123",
    customer_details: { email: "buyer@example.com" },
    payment_method_types: ["card"],
    metadata: { purchase_type: "design", user_id: "7", design_id: "42", certificate_ref: "BRE470-2026-00042" },
    ...overrides,
  };
}

function eventBody(type: string, object: Record<string, unknown>, id = "evt_1NqLive0001") {
  return JSON.stringify({ id, object: "event", type, data: { object } });
}

function sign(payload: string, secret = SECRET, timestamp?: number) {
  return signer.webhooks.generateTestHeaderString({ payload, secret, ...(timestamp ? { timestamp } : {}) });
}

async function post(url: string, payload: string, signature?: string) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(signature ? { "stripe-signature": signature } : {}) },
    body: payload,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

function expectNothingHappened() {
  expect(db.markDesignPaid).not.toHaveBeenCalled();
  expect(db.markCpdPaid).not.toHaveBeenCalled();
  expect(notifyOwner).not.toHaveBeenCalled();
  expect(generateDesignPackPdf).not.toHaveBeenCalled();
  expect(sendDesignPackEmail).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(async () => {
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  server = undefined;
  process.env = { ...savedEnv };
});

describe("without a signing secret", () => {
  it("does not register the route at all", async () => {
    const url = await start({ key: "sk_test_x", secret: undefined });
    const body = eventBody("checkout.session.completed", session());
    const res = await post(url, body);
    expect(res.status).toBe(404);
    expectNothingHappened();
  });

  it("does not register the route when only the API key is missing either", async () => {
    const url = await start({ key: undefined, secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    expect((await post(url, body, sign(body))).status).toBe(404);
    expectNothingHappened();
  });
});

describe("requests that are not from Stripe", () => {
  it("rejects a body with no signature", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const res = await post(url, eventBody("checkout.session.completed", session()));
    expect(res.status).toBe(400);
    expectNothingHappened();
  });

  it("rejects a signature made with a different secret", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    const res = await post(url, body, sign(body, "whsec_attacker_guess"));
    expect(res.status).toBe(400);
    expectNothingHappened();
  });

  it("rejects a body altered after it was signed", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const signed = eventBody("checkout.session.completed", session({ id: "cs_live_someone_elses" }));
    const altered = eventBody("checkout.session.completed", session({ id: "cs_live_mine_unpaid" }));
    const res = await post(url, altered, sign(signed));
    expect(res.status).toBe(400);
    expectNothingHappened();
  });

  it("rejects a genuine event replayed after the tolerance window", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    const anHourAgo = Math.floor(Date.now() / 1000) - 3600;
    const res = await post(url, body, sign(body, SECRET, anHourAgo));
    expect(res.status).toBe(400);
    expectNothingHappened();
  });

  it("rejects malformed JSON even when correctly signed", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = "{not json";
    const res = await post(url, body, sign(body));
    expect(res.status).toBe(400);
    expectNothingHappened();
  });
});

describe("a genuine paid design checkout", () => {
  it("records the payment against the session", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    const res = await post(url, body, sign(body));
    expect(res.status).toBe(200);
    expect(db.markDesignPaid).toHaveBeenCalledTimes(1);
    expect(db.markDesignPaid).toHaveBeenCalledWith("cs_live_a1b2c3", "pi_3abc", "buyer@example.com");
  });

  it("generates no document and sends no email", async () => {
    // The design exists and has an address to send to, so the pre-containment
    // handler would have rendered a pack and emailed it at this point.
    db.getDesignBySessionId.mockResolvedValue({
      id: 42,
      certificateRef: "BRE470-2026-00042",
      customerEmail: "buyer@example.com",
      projectName: "Plot 7",
      amountPence: 29999,
      paymentStatus: "completed",
    });
    generateDesignPackPdf.mockResolvedValue(Buffer.from("%PDF-1.4 stand-in"));
    sendDesignPackEmail.mockResolvedValue({ sent: true });
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    await post(url, body, sign(body));
    expect(generateDesignPackPdf).not.toHaveBeenCalled();
    expect(sendDesignPackEmail).not.toHaveBeenCalled();
    expect(db.updateDesignPackDelivery).not.toHaveBeenCalled();
  });

  it("tells the owner the design is awaiting engineering review", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    await post(url, body, sign(body));
    expect(notifyOwner).toHaveBeenCalledTimes(1);
    expect(notifyOwner.mock.calls[0][0].title).toMatch(/awaiting engineering review/i);
  });

  it("accepts a delayed payment method once it has actually succeeded", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.async_payment_succeeded", session());
    expect((await post(url, body, sign(body))).status).toBe(200);
    expect(db.markDesignPaid).toHaveBeenCalledTimes(1);
  });
});

describe("genuine events that must not count as payment", () => {
  it("ignores a completed checkout whose payment is still outstanding", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session({ payment_status: "unpaid" }));
    const res = await post(url, body, sign(body));
    expect(res.status).toBe(200);
    expectNothingHappened();
  });

  it("ignores a session with no purchase type", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session({ metadata: {} }));
    await post(url, body, sign(body));
    expectNothingHappened();
  });

  it("ignores a session for some other product on the same Stripe account", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody(
      "checkout.session.completed",
      session({ metadata: { purchase_type: "scaffold_pack" } })
    );
    await post(url, body, sign(body));
    expectNothingHappened();
  });

  it("does not treat an expired session as paid", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.expired", session({ payment_status: "unpaid" }));
    await post(url, body, sign(body));
    expectNothingHappened();
  });
});

describe("CPD purchases", () => {
  it("are recorded as CPD, never as a design", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody(
      "checkout.session.completed",
      session({
        amount_total: 1999,
        metadata: { purchase_type: "cpd", contact_name: "A Person", company_name: "Acme Piling", customer_email: "a@acme.test" },
      })
    );
    expect((await post(url, body, sign(body))).status).toBe(200);
    expect(db.markCpdPaid).toHaveBeenCalledWith("cs_live_a1b2c3", "pi_3abc");
    expect(db.markDesignPaid).not.toHaveBeenCalled();
  });
});
