import { packFields, type PackRecord } from "../shared/project-pack";
import { TERMS_VERSION, type StartChoice, receiptTerms } from "../shared/terms";
import { calculateDesign } from "../shared/bre470-calc";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { randomBytes, randomUUID } from "node:crypto";
import Stripe from "stripe";
import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";
import { appRouter } from "../server/routers";
import { createApp } from "../server/_core/http";
import * as payment from "../server/stripe";
import * as db from "../server/db";
import { designs, issuedDocuments, type User } from "../drizzle/schema";
import { database } from "../server/review/store";
import { sha256 } from "../server/review/integrity";
import { REVIEW_NOTICE } from "../shared/review";

// Real SDK against a local HTTP fixture. Nothing goes to Stripe or an external inbox.
const secret = "whsec_" + randomBytes(20).toString("hex");
const customerEmail = "buyer@example.test";
let checkout: URLSearchParams;
let sessionId: string;
let disputed = false;
let refundStatus = "succeeded";
let refusal: Record<string, unknown>;
let refundCalls = 0;
let failMail = false;
const mail: nodemailer.SendMailOptions[] = [];
const fixture = createServer((req, res) => {
  let body = "";
  req.on("data", chunk => (body += chunk));
  req.on("end", () => {
    const url = new URL(req.url!, "http://127.0.0.1");
    const params = new URLSearchParams(body);
    const send = (data: unknown) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    if (url.pathname === "/v1/checkout/sessions") {
      checkout = params;
      sessionId = "cs_test_" + req.headers["idempotency-key"];
      return send({
        id: sessionId,
        url: "https://checkout.stripe.com/fixture",
      });
    }
    if (url.pathname.startsWith("/v1/payment_intents/"))
      return send({
        id: url.pathname.split("/").pop(),
        currency: "gbp",
        livemode: false,
        amount_received: 30000,
        status: "succeeded",
        latest_charge: {
          paid: true,
          disputed,
          refunded: false,
          amount_refunded: 0,
        },
      });
    if (url.pathname === "/v1/refunds") {
      refundCalls++;
      if (
        req.headers["idempotency-key"] !==
        "reject-" + params.get("metadata[review_reference]")
      ) {
        res.statusCode = 400;
        return send({ error: { message: "Missing idempotency key" } });
      }
      refusal = {
        id: "re_" + randomUUID(),
        amount: Number(params.get("amount")),
        currency: "gbp",
        payment_intent: params.get("payment_intent"),
        status: refundStatus,
        metadata: {
          review_reference: params.get("metadata[review_reference]"),
          review_id: params.get("metadata[review_id]"),
        },
      };
      return send(refusal);
    }
    if (url.pathname.startsWith("/v1/refunds/"))
      return send({ ...refusal, status: refundStatus });
    res.statusCode = 404;
    send({ error: { message: "Unexpected test request" } });
  });
});
const app = createServer(createApp());
const port = (server: typeof app) => (server.address() as AddressInfo).port;
function as(user: User | null) {
  return appRouter.createCaller({
    req: { headers: { origin: "https://untrusted.example" } } as any,
    res: {} as any,
    user,
  });
}
let reviewer: ReturnType<typeof as>;
const guest = as(null);
beforeAll(async () => {
  for (const server of [fixture, app])
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_" + randomBytes(20).toString("hex"));
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  vi.stubEnv("OWNER_OPEN_ID", randomUUID());
  vi.stubEnv("REVIEWER_NAME", "Sandbox reviewer");
  vi.stubEnv("SMTP_HOST", "mail.example.test");
  vi.stubEnv("SMTP_USER", "review@example.test");
  vi.stubEnv("SMTP_PASS", randomUUID());
  vi.stubEnv("EMAIL_BCC", "");
  const client = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    host: "127.0.0.1",
    protocol: "http",
    port: port(fixture),
  });
  vi.spyOn(payment, "getStripe").mockReturnValue(client);
  vi.spyOn(nodemailer, "createTransport").mockReturnValue({
    async sendMail(options: nodemailer.SendMailOptions) {
      if (failMail) throw new Error("Simulated mail outage");
      mail.push(options);
      return { accepted: [options.to] };
    },
  } as any);
  await db.upsertUser({
    openId: process.env.OWNER_OPEN_ID!,
    role: "admin",
    name: "Test reviewer",
  });
  reviewer = as((await db.getUserByOpenId(process.env.OWNER_OPEN_ID!))!);
});
beforeEach(() => {
  mail.length = 0;
  failMail = false;
  disputed = false;
  refundCalls = 0;
  refundStatus = "succeeded";
});
afterAll(() => {
  fixture.close();
  app.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

async function webhook(type: string, object: unknown) {
  const payload = JSON.stringify({
    id: "evt_test_" + randomUUID(),
    type,
    livemode: false,
    data: { object },
  });
  const signature = payment
    .getStripe()
    .webhooks.generateTestHeaderString({ payload, secret });
  const res = await fetch(
    "http://127.0.0.1:" + port(app) + "/api/stripe/webhook",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": signature,
      },
      body: payload,
    }
  );
  return res.status;
}
async function buy(startChoice: StartChoice = "business") {
  const openId = randomUUID();
  await db.upsertUser({ openId, email: customerEmail, name: "Test customer" });
  const user = (await db.getUserByOpenId(openId))!;
  const caller = as(user);
  const input = {
    requestId: randomUUID(),
    termsVersion: TERMS_VERSION,
    startChoice,
    projectName: "Isolated checkout",
    // Existing repository regression fixture. No engineering expected value is asserted.
    calculationInputs: {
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
    },
    calculationResult: { summary: "tampered input" },
    loadSource: "Existing regression fixture",
  };
  const first = await caller.design.createCheckout(input);
  const retry = await caller.design.createCheckout(input);
  expect(retry).toEqual(first);
  expect(checkout.get("line_items[0][price_data][unit_amount]")).toBe("30000");
  expect(checkout.get("metadata[certificate_ref]")).toBe(first.certificateRef);
  expect(checkout.get("success_url")).toMatch(/^http:\/\/127\.0\.0\.1:3000\//);
  const { designId } = first;
  const key = { reference: first.certificateRef, email: customerEmail };
  await expect(caller.design.downloadPack({ designId })).rejects.toThrow();
  await expect(guest.review.status(key)).rejects.toThrow();
  const session = {
    id: sessionId,
    payment_intent: "pi_" + randomUUID(),
    currency: "gbp",
    amount_total: 30000,
    amount_subtotal: 30000,
    mode: "payment",
    payment_status: "paid",
    status: "complete",
    customer_email: customerEmail,
    livemode: false,
    client_reference_id: String(user.id),
    metadata: Object.fromEntries(
      ["purchase_type", "user_id", "design_id", "certificate_ref"].map(key => [
        key,
        checkout.get("metadata[" + key + "]"),
      ])
    ),
  };
  const pay = () => webhook("checkout.session.completed", session);
  expect(await Promise.all([pay(), pay(), pay()])).toEqual([200, 200, 200]);
  const detail = () => reviewer.admin.designDetail({ designId });
  const row = await detail();
  expect(row).toMatchObject({
    paymentStatus: "completed",
    reviewState: "PAID_AWAITING_REVIEW",
    certificateIssued: false,
    certificateIssuedAt: null,
    packEmailedAt: null,
    stripePaymentIntentId: session.payment_intent,
  });
  expect(row.calculationResult).not.toHaveProperty("summary", "tampered input");
  // Including unrounded doubles inside the substituted audit trail.
  expect(row.calculationInputs).toEqual(input.calculationInputs);
  expect(row.calculationResult).toEqual(
    calculateDesign(input.calculationInputs)
  );
  expect(row.events).toHaveLength(1);
  expect(await caller.design.list()).toHaveLength(1);
  expect(mail.filter(m => m.to === customerEmail)).toHaveLength(1);
  expect(mail.filter(m => m.to === "owner@example.test")).toHaveLength(1);
  const receipt = mail.find(m => m.to === customerEmail)?.text;
  expect(receipt).toContain(REVIEW_NOTICE);
  expect(receipt).toContain(receiptTerms(TERMS_VERSION, startChoice));
  expect(row).toMatchObject({
    startChoice,
    termsVersion: TERMS_VERSION,
    checkoutStartedAt: expect.any(Date),
  });
  expect(mail.every(m => !m.attachments?.length)).toBe(true);
  await expect(caller.design.createCheckout(input)).rejects.toThrow(
    "no longer pending"
  );
  await expect(caller.design.downloadPack({ designId })).rejects.toThrow();
  await expect(
    reviewer.review.action({
      designId,
      version: 1,
      action: "issue",
      confirmed: true,
    })
  ).rejects.toThrow();
  return { caller, designId, key, detail, pay, session };
}

it("handles query, reply, named decision, one atomic issue, retry and identical download", async () => {
  const { caller, designId, key, detail, pay } = await buy();
  await expect(
    guest.review.status({ ...key, email: "other@example.test" })
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
  await reviewer.review.action({ designId, version: 1, action: "begin" });
  await reviewer.review.action({
    designId,
    version: 2,
    action: "query",
    note: "Confirm the load reference.",
  });
  expect(await guest.review.status(key)).toMatchObject({
    state: "QUERIED",
    question: "Confirm the load reference.",
  });
  expect(mail.at(-1)?.text).toContain("Confirm the load reference.");
  const reply = { ...key, note: "See original supplier sheet.", version: 3 };
  await expect(
    guest.review.reply({ ...reply, email: "other@example.test" })
  ).rejects.toThrow();
  expect((await guest.review.reply(reply)).state).toBe("UNDER_REVIEW");
  await expect(guest.review.reply(reply)).rejects.toThrow();
  expect((await detail()).events[0].note).toBe(reply.note);
  const pendingDecision = {
    designId,
    version: 4,
    action: "approve" as const,
    revision: "T02",
    note: "Private fixture",
    confirmed: true as const,
  };
  await expect(reviewer.review.action(pendingDecision)).rejects.toThrow(
    /project record/
  );
  expect((await detail()).reviewState).toBe("UNDER_REVIEW");
  const pack = Object.fromEntries(
    packFields.map(([k]) => [k, "Synthetic test record for " + k])
  ) as PackRecord;
  await reviewer.review.action({
    designId,
    version: 4,
    action: "approve",
    pack,
    revision: "T02",
    note: "Synthetic test only",
    confirmed: true,
  });
  expect(await detail()).toMatchObject({
    reviewState: "APPROVED",
    revision: "T02",
    reviewerName: "Sandbox reviewer",
    certificateIssued: false,
  });
  expect((await detail()).issueDetails).toEqual(pack);
  expect(await caller.design.get({ designId })).not.toHaveProperty(
    "reviewNotes"
  );
  await expect(caller.design.downloadPack({ designId })).rejects.toThrow();
  expect(mail.every(m => !m.attachments?.length)).toBe(true);
  const issue = () =>
    reviewer.review.action({
      designId,
      version: 5,
      action: "issue",
      confirmed: true,
    });
  disputed = true;
  await expect(issue()).rejects.toThrow("dispute");
  disputed = false;
  failMail = true;
  const warning = vi.spyOn(console, "warn").mockImplementationOnce(() => {});
  const results = await Promise.allSettled([issue(), issue()]);
  expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
  warning.mockRestore();
  const issued = await detail();
  expect(issued).toMatchObject({
    reviewState: "ISSUED",
    packEmailStatus: "failed",
    certificateIssued: true,
  });
  failMail = false;
  await reviewer.review.action({ designId, version: 6, action: "retryMail" });
  await reviewer.review.action({ designId, version: 6, action: "retryMail" });
  const doc = await caller.design.downloadPack({ designId });
  const bytes = Buffer.from(doc.base64, "base64");
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(sha256(bytes)).toBe(issued.sha256);
  expect(mail.filter(m => m.attachments?.length)).toHaveLength(1);
  expect(mail.at(-1)?.attachments?.[0]?.content).toEqual(bytes);
  expect(await guest.review.status(key)).toMatchObject({
    state: "ISSUED",
    delivery: "sent",
    revision: "T02",
  });
  expect(await pay()).toBe(200);
  expect((await detail()).events).toHaveLength(6);
  await expect(
    reviewer.review.action({
      designId,
      version: 6,
      action: "reject",
      note: "No",
      confirmed: true,
    })
  ).rejects.toThrow();
  await expect(reviewer.design.downloadPack({ designId })).rejects.toThrow();
  const connection = await database();
  expect(
    await connection
      .select({ hash: issuedDocuments.sha256 })
      .from(issuedDocuments)
      .where(eq(issuedDocuments.designId, designId))
  ).toEqual([{ hash: doc.sha256 }]);
});

it("rejects and refunds the original charge exactly once", async () => {
  const { designId, key, session, detail, pay } = await buy();
  const reject = () =>
    reviewer.review.action({
      designId,
      version: 1,
      action: "reject",
      note: "Further investigation needed",
      confirmed: true,
    });
  await reject();
  await expect(reject()).rejects.toThrow();
  expect(refundCalls).toBe(1);
  expect(refusal).toMatchObject({
    payment_intent: session.payment_intent,
    amount: 30000,
  });
  expect(await webhook("refund.updated", refusal)).toBe(200);
  expect(await pay()).toBe(200);
  expect(await guest.review.status(key)).toMatchObject({
    state: "REJECTED_REFUNDED",
    reason: "Further investigation needed",
  });
  expect((await detail()).certificateIssued).toBe(false);
  expect(mail.filter(m => String(m.subject).includes("refunded"))).toHaveLength(
    1
  );
  expect(mail.every(m => !m.attachments?.length)).toBe(true);
});

it("locks pending refunds until Stripe confirms, including out-of-order events", async () => {
  const { designId, key } = await buy();
  refundStatus = "pending";
  await reviewer.review.action({
    designId,
    version: 1,
    action: "reject",
    note: "Scope",
    confirmed: true,
  });
  expect((await guest.review.status(key)).payment).toBe("refund_pending");
  expect(mail).toHaveLength(2);
  await expect(
    reviewer.review.action({ designId, version: 3, action: "begin" })
  ).rejects.toThrow();
  expect(
    await webhook("refund.updated", { ...refusal, status: "succeeded" })
  ).toBe(200);
  expect(await webhook("refund.created", refusal)).toBe(200);
  expect((await guest.review.status(key)).state).toBe("REJECTED_REFUNDED");
  expect(mail).toHaveLength(3);
});

it("blocks approval of an altered snapshot", async () => {
  const { designId } = await buy();
  await reviewer.review.action({ designId, version: 1, action: "begin" });
  const connection = await database();
  await connection
    .update(designs)
    .set({ loadSource: "edited" })
    .where(eq(designs.id, designId));
  await expect(
    reviewer.review.action({
      designId,
      version: 2,
      action: "approve",
      revision: "T01",
      note: "Test",
      confirmed: true,
    })
  ).rejects.toThrow("altered");
});

it("holds deferred personal orders without blocking a full refund", async () => {
  const { designId, key, detail } = await buy("consumer_later");
  const row = await detail();
  expect(row.reviewNotBefore?.getTime()).toBeGreaterThan(
    Date.now() + 13 * 86_400_000
  );
  expect(await guest.review.status(key)).toMatchObject({
    reviewNotBefore: row.reviewNotBefore,
  });
  await expect(
    reviewer.review.action({ designId, version: 1, action: "begin" })
  ).rejects.toThrow("cancellation period");
  expect((await detail()).reviewVersion).toBe(1);
  await reviewer.review.action({
    designId,
    version: 1,
    action: "reject",
    note: "Cancelled before starting",
    confirmed: true,
  });
  expect((await guest.review.status(key)).state).toBe("REJECTED_REFUNDED");
  expect(refundCalls).toBe(1);
});

it("permits an express start and detects a later change to the recorded choice", async () => {
  const { designId, detail } = await buy("consumer_now");
  expect((await detail()).reviewNotBefore).toBeNull();
  await reviewer.review.action({ designId, version: 1, action: "begin" });
  const connection = await database();
  await connection
    .update(designs)
    .set({ startChoice: "business" })
    .where(eq(designs.id, designId));
  await expect(
    reviewer.review.action({
      designId,
      version: 2,
      action: "approve",
      note: "Fixture",
      revision: "T01",
      confirmed: true,
    })
  ).rejects.toThrow("altered");
});

it("reports one session and payment for a retried checkout with repeated signed deliveries", async () => {
  const before = await reviewer.admin.activity();
  expect(before.sandbox).toBe(true);
  const { caller, pay } = await buy();
  expect(await pay()).toBe(200);
  await expect(caller.admin.activity()).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await expect(guest.admin.activity()).rejects.toThrow();
  const after = await reviewer.admin.activity();
  expect(after.events).toEqual({
    ...before.events,
    checkout_started: before.events.checkout_started + 1,
    payment_completed: before.events.payment_completed + 1,
  });
  expect(JSON.stringify(after)).not.toContain(customerEmail);
});

it("accepts only anonymous browser counts, respects privacy signals and ignores forged orders", async () => {
  const before = await reviewer.admin.activity();
  const post = async (
    body: unknown,
    headers: Record<string, string> = {},
    suffix = ""
  ) => {
    const response = await fetch(
      "http://127.0.0.1:" + port(app) + "/api/count" + suffix,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: process.env.PUBLIC_ORIGIN!,
          ...headers,
        },
        body: JSON.stringify(body),
      }
    );
    expect(response.headers.get("set-cookie")).toBeNull();
    return response.status;
  };
  const run = { event: "calculation_run" };
  const quote = { event: "quote_clicked" };
  expect(await post({ event: "payment_completed" })).toBe(400);
  expect(await post({ event: "checkout_started" })).toBe(400);
  expect(await post({ ...run, email: customerEmail })).toBe(400);
  expect(await post([run])).toBe(400);
  expect(await post(quote, {}, "?extra=1")).toBe(400);
  expect(await post(quote, { origin: "https://untrusted.example" })).toBe(403);
  expect(await post(quote, { "sec-gpc": "1" })).toBe(204);
  expect(await post(run, { dnt: "1" })).toBe(204);
  const original = process.env.ANALYTICS_ENABLED;
  try {
    process.env.ANALYTICS_ENABLED = "0";
    expect(await post(quote)).toBe(204);
    expect((await reviewer.admin.activity()).enabled).toBe(false);
  } finally {
    if (original === undefined) delete process.env.ANALYTICS_ENABLED;
    else process.env.ANALYTICS_ENABLED = original;
  }
  expect((await reviewer.admin.activity()).events).toEqual(before.events);
  expect(
    await Promise.all([post(run), post(run), post(run), post(quote)])
  ).toEqual([204, 204, 204, 204]);
  expect((await reviewer.admin.activity()).events).toEqual({
    ...before.events,
    calculation_run: before.events.calculation_run + 3,
    quote_clicked: before.events.quote_clicked + 1,
  });
});
