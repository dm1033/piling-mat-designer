import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { randomBytes, randomUUID } from "node:crypto";
import Stripe from "stripe";
import { appRouter } from "../server/routers";
import { createApp } from "../server/_core/http";
import * as payment from "../server/stripe";
import * as db from "../server/db";

// The SDK posts to a local Stripe fixture. Real signatures, Express and MySQL.
// No call to an external payment provider, no live credentials and no mail.
const sessionId = "cs_test_" + randomUUID();
const secret = "whsec_" + randomBytes(20).toString("hex");
let checkout: URLSearchParams;
const fixture = createServer((req, res) => {
  let body = "";
  req.on("data", chunk => (body += chunk));
  req.on("end", () => {
    checkout = new URLSearchParams(body);
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        id: sessionId,
        url: "https://checkout.stripe.com/fixture",
      })
    );
  });
});
const app = createServer(createApp());
const port = (server: typeof app) => (server.address() as AddressInfo).port;

beforeAll(async () => {
  for (const server of [fixture, app])
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_" + randomBytes(20).toString("hex"));
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  const client = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    host: "127.0.0.1",
    protocol: "http",
    port: port(fixture),
  });
  vi.spyOn(payment, "getStripe").mockReturnValue(client);
});

afterAll(() => {
  fixture.close();
  app.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("creates a server-priced session and settles concurrent signed retries once without issuing", async () => {
  const openId = randomUUID();
  await db.upsertUser({
    openId,
    email: "buyer@example.test",
    name: "Test customer",
  });
  const user = await db.getUserByOpenId(openId);
  const caller = appRouter.createCaller({
    req: { headers: { origin: "https://untrusted.example" } } as any,
    res: {} as any,
    user: user!,
  });
  const input = {
    requestId: randomUUID(),
    projectName: "Isolated checkout",
    calculationInputs: {},
    calculationResult: {},
  };
  const first = await caller.design.createCheckout(input);
  const retry = await caller.design.createCheckout(input);
  expect(retry).toEqual(first);
  expect(checkout.get("line_items[0][price_data][unit_amount]")).toBe("29999");
  expect(checkout.get("metadata[certificate_ref]")).toBe(first.certificateRef);
  expect(checkout.get("success_url")).toMatch(/^http:\/\/127\.0\.0\.1:3000\//);
  const session = {
    id: sessionId,
    payment_intent: "pi_" + randomUUID(),
    currency: "gbp",
    amount_total: 29999,
    amount_subtotal: 29999,
    mode: "payment",
    payment_status: "paid",
    status: "complete",
    customer_email: "buyer@example.test",
    livemode: false,
    client_reference_id: String(user!.id),
    metadata: Object.fromEntries(
      ["purchase_type", "user_id", "design_id", "certificate_ref"].map(key => [
        key,
        checkout.get("metadata[" + key + "]"),
      ])
    ),
  };
  const payload = JSON.stringify({
    id: "evt_test_" + randomUUID(),
    type: "checkout.session.completed",
    livemode: false,
    data: { object: session },
  });
  const signature = payment
    .getStripe()
    .webhooks.generateTestHeaderString({ payload, secret });
  const post = () =>
    fetch("http://127.0.0.1:" + port(app) + "/api/stripe/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": signature,
      },
      body: payload,
    });
  const responses = await Promise.all([post(), post(), post()]);
  expect(responses.map(r => r.status)).toEqual([200, 200, 200]);
  expect(await db.getDesignBySessionId(sessionId)).toMatchObject({
    paymentStatus: "completed",
    certificateIssued: false,
    certificateIssuedAt: null,
    packEmailedAt: null,
    stripePaymentIntentId: session.payment_intent,
  });
  expect(await caller.design.list()).toHaveLength(1);
  await expect(caller.design.createCheckout(input)).rejects.toThrow(
    "no longer pending"
  );
});
