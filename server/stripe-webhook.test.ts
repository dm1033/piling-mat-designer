/**
 * Tests for the Stripe webhook handler itself.
 *
 * These start a real Express app with the real route registered and post to
 * it over HTTP. Signatures are produced with Stripe's own signing code, so a
 * request is accepted or rejected for the reason it would be in production.
 *
 * This file is about the door: what gets through to event processing and what
 * the route answers. What a genuine event may then change (payment binding,
 * the ledger, replays, refunds, disputes) is tested against a real database
 * in assurance/assurance.db.test.ts, including through this same route.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import Stripe from "stripe";
import type { AddressInfo } from "net";
import type { Server } from "http";

const processStripeEvent = vi.hoisted(() => vi.fn());
const notifyOwner = vi.hoisted(() => vi.fn().mockResolvedValue(true));
const generateDesignPackPdf = vi.hoisted(() => vi.fn());
const sendDesignPackEmail = vi.hoisted(() => vi.fn());

vi.mock("./assurance/payments", () => ({ processStripeEvent }));
vi.mock("./assurance/db", () => ({ requireDb: vi.fn().mockResolvedValue({}) }));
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
  expect(processStripeEvent).not.toHaveBeenCalled();
  expect(notifyOwner).not.toHaveBeenCalled();
  expect(generateDesignPackPdf).not.toHaveBeenCalled();
  expect(sendDesignPackEmail).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  processStripeEvent.mockResolvedValue({ outcome: "ignored", detail: "stand-in" });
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

describe("a genuine, correctly signed event", () => {
  it("is handed to event processing exactly as Stripe sent it", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    const res = await post(url, body, sign(body));
    expect(res.status).toBe(200);
    expect(processStripeEvent).toHaveBeenCalledTimes(1);
    const event = processStripeEvent.mock.calls[0][1];
    expect(event).toMatchObject({ id: "evt_1NqLive0001", type: "checkout.session.completed" });
    expect(event.data.object).toMatchObject({ id: "cs_live_a1b2c3", amount_total: 29999 });
  });

  it("passes on every event type; deciding what counts is not the route's job", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    for (const [i, type] of ["checkout.session.async_payment_succeeded", "checkout.session.expired", "charge.refunded", "charge.dispute.created"].entries()) {
      const body = eventBody(type, session(), `evt_1NqLive10${i}`);
      expect((await post(url, body, sign(body))).status).toBe(200);
    }
    expect(processStripeEvent.mock.calls.map(c => c[1].type)).toEqual([
      "checkout.session.async_payment_succeeded",
      "checkout.session.expired",
      "charge.refunded",
      "charge.dispute.created",
    ]);
  });

  it("tells the owner what processing says they should be told, and nothing otherwise", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());

    await post(url, body, sign(body));
    expect(notifyOwner).not.toHaveBeenCalled();

    processStripeEvent.mockResolvedValue({ outcome: "applied", detail: "x", notify: { title: "Paid design awaiting engineering review", content: "c" } });
    await post(url, body, sign(body));
    expect(notifyOwner).toHaveBeenCalledTimes(1);
    expect(notifyOwner.mock.calls[0][0].title).toMatch(/awaiting engineering review/i);
  });

  it("answers 200 to a repeat delivery, so Stripe stops resending it", async () => {
    processStripeEvent.mockResolvedValue({ outcome: "duplicate", detail: "event already recorded" });
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    expect((await post(url, body, sign(body))).status).toBe(200);
    expect(notifyOwner).not.toHaveBeenCalled();
  });

  it("answers 500 if the event could not be recorded, so Stripe sends it again", async () => {
    processStripeEvent.mockRejectedValue(new Error("database unavailable"));
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    expect((await post(url, body, sign(body))).status).toBe(500);
    expect(notifyOwner).not.toHaveBeenCalled();
  });

  it("still answers 200 if telling the owner fails; the payment is already recorded", async () => {
    processStripeEvent.mockResolvedValue({ outcome: "applied", detail: "x", notify: { title: "t", content: "c" } });
    notifyOwner.mockRejectedValueOnce(new Error("notification service down"));
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    expect((await post(url, body, sign(body))).status).toBe(200);
  });

  it("never renders a document or sends an email, whatever processing returns", async () => {
    processStripeEvent.mockResolvedValue({ outcome: "applied", detail: "x", notify: { title: "t", content: "c" } });
    generateDesignPackPdf.mockResolvedValue(Buffer.from("%PDF-1.4 stand-in"));
    sendDesignPackEmail.mockResolvedValue({ sent: true });
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session());
    await post(url, body, sign(body));
    expect(generateDesignPackPdf).not.toHaveBeenCalled();
    expect(sendDesignPackEmail).not.toHaveBeenCalled();
  });

  it("the route and the payment code do not import the PDF renderer or the mailer at all", async () => {
    const { readFileSync } = await import("node:fs");
    for (const file of ["server/stripe-webhook.ts", "server/assurance/payments.ts"]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/from\s+["'][^"']*\/(pdf|email)["']/);
      expect(src, file).not.toMatch(/generateDesignPackPdf|sendDesignPackEmail|issueRevision/);
    }
  });
});

describe("the hosting platform's own test events", () => {
  it("are acknowledged without being processed", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session(), "evt_test_platform_check");
    const res = await post(url, body, sign(body));
    expect(res).toMatchObject({ status: 200, body: { verified: true } });
    expectNothingHappened();
  });

  it("but only when correctly signed", async () => {
    const url = await start({ key: "sk_test_x", secret: SECRET });
    const body = eventBody("checkout.session.completed", session(), "evt_test_platform_check");
    expect((await post(url, body, sign(body, "whsec_wrong"))).status).toBe(400);
  });
});
