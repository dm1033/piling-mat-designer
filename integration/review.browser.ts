// Rehearse browser, tRPC, MySQL, Stripe SDK and SMTP together on loopback.
// The identity provider, hosted card entry and Stripe servers are replaced.
// The real service rehearsal remains a release step in DEPLOYMENT.md.
import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo, Server } from "node:net";
import { resolve } from "node:path";
import { once } from "node:events";
import { chromium, type Page } from "playwright";
import { SMTPServer } from "smtp-server";
import { simpleParser, type ParsedMail } from "mailparser";
import Stripe from "stripe";
import { createApp, serveStatic } from "../server/_core/http";
import { localArchive } from "./storage";
import { localIdentity } from "./identity";
import { COOKIE_NAME } from "../shared/const";
import { REVIEW_NOTICE } from "../shared/review";
import { packFields } from "../shared/project-pack";
import { TERMS_VERSION } from "../shared/terms";
import * as db from "../server/db";
import { sha256 } from "../server/review/integrity";
import { archivedPack, packForDelivery } from "../server/review/archive";
import * as stripe from "../server/stripe";

const dir = process.env.BRE470_LOCAL_REHEARSAL;
if (
  !dir ||
  process.env.STRIPE_MODE !== "test" ||
  process.env.NODE_EXTRA_CA_CERTS !== resolve(dir, "cert.pem")
) {
  throw new Error(
    "Run pnpm test:journey with a local disposable TEST_DATABASE_URL"
  );
}
const local = "127.0.0.1";
const port = (server: Server) => (server.address() as AddressInfo).port;
let root: string;
const testMail: ParsedMail[] = [];
const tls = {
  key: readFileSync(resolve(dir, "key.pem")),
  cert: readFileSync(resolve(dir, "cert.pem")),
};
const code = () => randomBytes(32).toString("hex");
const email = "site@example.test";
const config = {
  AUTH_PROVIDER: "oidc",
  JWT_SECRET: code(),
  REVIEWER_NAME: "Sandbox reviewer",
  OWNER_EMAIL: "owner@example.test",
  SMTP_HOST: local,
  SMTP_USER: "mail@example.test",
  SMTP_PASS: code(),
  EMAIL_FROM: "mail@example.test",
  EMAIL_BCC: "",
  STRIPE_SECRET_KEY: "sk_test_" + code(),
  STRIPE_WEBHOOK_SECRET: "whsec_" + code(),
};
const smtp = new SMTPServer({
  ...tls,
  disableReverseLookup: true,
  onAuth(auth, session, cb) {
    if (
      !session.secure ||
      auth.username !== config.SMTP_USER ||
      auth.password !== config.SMTP_PASS
    )
      return cb(new Error("Test auth denied"));
    cb(null, { user: "test-sender" });
  },
  onData(stream, _session, cb) {
    simpleParser(stream).then(msg => {
      testMail.push(msg);
      cb();
    }, cb);
  },
});
const checkouts: {
  id: string;
  p: URLSearchParams;
  key: string | string[] | undefined;
}[] = [];
const fixture = createServer((req, res) => {
  const send = (v: unknown) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(v));
  };
  const url = new URL(req.url!, root);
  if (url.pathname.startsWith("/v1/payment_intents/"))
    return send({
      id: url.pathname.split("/").pop(),
      currency: "gbp",
      livemode: false,
      amount_received: 30000,
      status: "succeeded",
      latest_charge: {
        paid: true,
        disputed: false,
        refunded: false,
        amount_refunded: 0,
      },
    });
  let body = "";
  req.on("data", chunk => (body += chunk));
  req.on("end", () => {
    const p = new URLSearchParams(body);
    if (url.pathname === "/v1/checkout/sessions") {
      const id = "cs_test_" + randomUUID();
      checkouts.push({ id, p, key: req.headers["idempotency-key"] });
      return send({ id, url: root + "/checkout-fixture/" + id });
    }
    if (url.pathname === "/v1/refunds")
      return send({
        id: "re_" + randomUUID(),
        amount: Number(p.get("amount")),
        currency: "gbp",
        payment_intent: p.get("payment_intent"),
        status: "succeeded",
        metadata: {
          review_reference: p.get("metadata[review_reference]"),
          review_id: p.get("metadata[review_id]"),
        },
      });
    res.statusCode = 400;
    send({ error: { message: "Unexpected test request" } });
  });
});
async function audit(page: Page, label: string) {
  await page.addScriptTag({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  const violations = await page.evaluate(async () => {
    const { violations } = await (
      window as typeof window & { axe: typeof import("axe-core") }
    ).axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
      },
    });
    return violations.map(v => [
      v.id,
      v.nodes[0].target,
      v.nodes[0].failureSummary,
    ]);
  });
  expect(violations, label).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    label
  ).toBe(page.viewportSize()!.width);
}
async function createPayment(requester: Page, buyer: string, signIn = false) {
  // Existing software fixture from design-pack.test.ts. No engineering benchmark.
  const inputs = {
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
  await requester.goto(root + "/calculator");
  await requester.locator("#unusualLoading").selectOption("no");
  await requester.getByLabel("Geosynthetic reinforcement").check();
  for (const [k, v] of Object.entries(inputs))
    if (typeof v === "number") await requester.locator("#" + k).fill(String(v));
  await requester.getByRole("button", { name: "Review options" }).click();
  if (signIn) {
    await requester
      .getByRole("button", { name: "Submit for engineering review — £300.00" })
      .click();
    await requester.getByRole("button", { name: "Restore my entries" }).click();
    await requester.getByRole("button", { name: "Review options" }).click();
    const cookies = await requester.context().cookies(root);
    expect(cookies.find(c => c.name === COOKIE_NAME)).toMatchObject({
      httpOnly: true,
      sameSite: "Lax",
    });
    expect(cookies.some(c => c.name === "bre470_login")).toBe(false);
  }
  const user = await db.getUserByOpenId(buyer);
  expect(user).toMatchObject({ role: "user", email });
  await requester
    .getByLabel("Project name")
    .fill("Training yard · test submission");
  await requester.getByLabel("Site location").fill("Demonstration site");
  await requester.getByLabel("Client (optional)").fill("Example Contractor");
  await requester
    .getByLabel("Supplier loading sheet reference")
    .fill("Test loading sheet · revision 02");
  await requester.locator("#review-start").selectOption("business");
  const accept = requester.locator("#review input[name=terms]");
  expect(await accept.isChecked()).toBe(false);
  expect(await accept.getAttribute("value")).toBe(TERMS_VERSION);
  expect(await accept.evaluate(el => el.closest("form")!.checkValidity())).toBe(
    false
  );
  await accept.check();
  await requester.locator("#review-start").selectOption("consumer_now");
  expect(await accept.isChecked()).toBe(false);
  await requester.locator("#review-start").selectOption("business");
  await accept.check();
  await audit(requester, "Checkout");
  await requester
    .getByRole("button", { name: "Submit for engineering review — £300.00" })
    .click();
  await requester
    .getByRole("heading", { name: "Stripe HTTP test fixture" })
    .waitFor();
  const { id: sessionId, p: params, key } = checkouts.at(-1)!;
  expect(params.get("line_items[0][price_data][unit_amount]")).toBe("30000");
  expect(params.get("line_items[0][price_data][currency]")).toBe("gbp");
  expect(params.get("mode")).toBe("payment");
  expect(params.get("metadata[purchase_type]")).toBe("design");
  expect(params.get("metadata[user_id]")).toBe(String(user!.id));
  const id = Number(params.get("metadata[design_id]"));
  const certificateRef = params.get("metadata[certificate_ref]")!;
  expect(key).toBe("review-" + certificateRef);
  const pending = await db.getDesignByCertRef(certificateRef);
  expect(pending!.reviewState).toBe("DRAFT");
  expect(pending!.stripeSessionId).toBe(sessionId);
  expect(pending!.calculationInputs).toEqual(inputs);
  expect(params.get("success_url")).toBe(
    root + "/payment-success?design_id=" + id
  );
  const payload = JSON.stringify({
    id: "evt_test_" + randomUUID(),
    type: "checkout.session.completed",
    livemode: false,
    data: {
      object: {
        id: sessionId,
        metadata: {
          purchase_type: "design",
          design_id: String(id),
          certificate_ref: certificateRef,
          user_id: String(user!.id),
        },
        client_reference_id: String(user!.id),
        livemode: false,
        payment_status: "paid",
        mode: "payment",
        status: "complete",
        currency: "gbp",
        customer_details: { email },
        amount_subtotal: 30000,
        amount_total: 30000,
        payment_intent: "pi_" + randomUUID(),
      },
    },
  });
  const signature = stripe.getStripe().webhooks.generateTestHeaderString({
    payload,
    secret: config.STRIPE_WEBHOOK_SECRET,
  });
  const res = await fetch(root + "/api/stripe/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": signature,
    },
    body: payload,
  });
  expect(res.status).toBe(200);
  const replay = await fetch(root + "/api/stripe/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": signature,
    },
    body: payload,
  });
  expect(replay.status).toBe(200);
  await requester.goto(params.get("success_url")!);
  await requester.getByRole("heading", { name: "Payment received" }).waitFor();
  await requester.getByText(certificateRef, { exact: true }).waitFor();
  return { id, certificateRef };
}
it("receives a submission, queries, issues once and refunds a second submission", async () => {
  for (const [k, v] of Object.entries(config)) vi.stubEnv(k, v);
  const app = createApp();
  app.get("/checkout-fixture/:id", (_req, res) =>
    res.type("html").send("<h1>Stripe HTTP test fixture</h1>")
  );
  serveStatic(app, resolve("dist/public"));
  const http = createServer(app);
  const errors: string[] = [];
  let archive: Awaited<ReturnType<typeof localArchive>> | undefined;
  let provider: Awaited<ReturnType<typeof localIdentity>> | undefined;
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const relay = smtp.listen(0, local);
    await Promise.all([
      once(fixture.listen(0, local), "listening"),
      once(http.listen(0, local), "listening"),
      once(relay, "listening"),
    ]);
    smtp.on("error", e => errors.push(e.message));
    root = "http://" + local + ":" + port(http);
    archive = await localArchive(tls);
    provider = await localIdentity(tls, root);
    const issuer = provider.issuer;
    const buyer = provider.id("customer");
    vi.stubEnv("OWNER_OPEN_ID", provider.id("owner"));
    vi.stubEnv("OIDC_CLIENT_ID", provider.clientId);
    vi.stubEnv("OIDC_CLIENT_SECRET", provider.secret);
    vi.stubEnv("OIDC_ISSUER", issuer);
    vi.stubEnv("PUBLIC_ORIGIN", root);
    vi.stubEnv("SMTP_PORT", String(port(relay)));
    const client = new Stripe(config.STRIPE_SECRET_KEY, {
      host: local,
      port: port(fixture),
      protocol: "http",
    });
    vi.spyOn(stripe, "getStripe").mockReturnValue(client);
    // Chromium has its own trust store. Permit the local one-day test
    // certificate in these contexts. Browser traffic is loopback-only.
    const p = await b.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 1460, height: 1100 },
      locale: "en-GB",
    });
    const guest = await b.newPage({ viewport: { width: 390, height: 844 } });
    const requester = await b.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 1300, height: 880 },
      locale: "en-GB",
    });
    for (const page of [p, guest, requester]) {
      page.setDefaultTimeout(10000);
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => {
        if ([root, issuer].includes(new URL(route.request().url()).origin))
          return route.continue();
        errors.push("External request attempted");
        return route.abort();
      });
    }
    const button = (name: string, page = p) =>
      page.getByRole("button", { name, exact: true }).click();
    provider.loginAs("customer");
    const order = await createPayment(requester, buyer, true);
    expect(testMail).toHaveLength(2);
    expect(
      testMail.some(
        m => m.text?.includes(REVIEW_NOTICE) && m.text.includes(TERMS_VERSION)
      )
    ).toBe(true);
    expect(testMail.every(m => !m.attachments.length)).toBe(true);
    provider.loginAs("owner");
    await p.goto(root + "/admin/designs");
    await button("Sign in");
    await p.getByRole("searchbox").fill(order.certificateRef);
    await audit(p, "Admin queue");
    await p.getByText(order.certificateRef, { exact: true }).click();
    await p.getByRole("button", { name: "Start review" }).waitFor();
    await audit(p, "Admin detail");
    await p.setViewportSize({ width: 360, height: 780 });
    await audit(p, "Admin mobile");
    await p.setViewportSize({ width: 1460, height: 1100 });
    await button("Start review");
    await button("Query");
    const query =
      "Please confirm the loading sheet revision for this rig configuration.";
    await p.getByLabel("Question for customer").fill(query);
    await button("Send question");
    await p
      .getByText(/Information needed/)
      .first()
      .waitFor();
    expect(testMail.at(-1)!.text).toContain(query);
    await guest.goto(root + "/status");
    await guest.getByLabel("Design reference").fill(order.certificateRef);
    await guest.getByLabel("Checkout email").fill(email);
    await button("Check status", guest);
    await guest.getByText(query).waitFor();
    await audit(guest, "Customer query");
    const reply = "Revision 02 is the current supplier sheet for this test.";
    await guest.getByLabel("Your reply").fill(reply);
    await button("Send reply", guest);
    await guest.getByText(/Thank you/).waitFor();
    expect(testMail.at(-1)?.headers.get("to")).toMatchObject({
      text: config.OWNER_EMAIL,
    });
    await p.reload();
    await p.getByText(reply).waitFor();
    await p.getByRole("button", { name: "Approve", exact: true }).waitFor();
    await button("Approve");
    await p.getByLabel("Revision", { exact: true }).fill("T02");
    for (const [key, label] of packFields) {
      await p
        .getByLabel(label, { exact: true })
        .fill("Synthetic trace only for " + key);
    }
    await p
      .getByLabel("Private review notes")
      .fill("Synthetic test only. No project review.");
    await p.getByRole("checkbox").check();
    await button("Approve review");
    await p
      .getByText(/awaiting issue/)
      .first()
      .waitFor();
    expect(testMail.every(m => !m.attachments.length)).toBe(true);
    expect(archive.objects.size).toBe(0);
    await button("Issue pack");
    await p.getByRole("checkbox").check();
    await button("Issue PDF and email customer");
    await p
      .getByText(/Pack issued/)
      .first()
      .waitFor();
    await button("Check status", guest);
    await guest.getByText(/PDF was sent/).waitFor();
    const issued = (await db.getDesignByCertRef(order.certificateRef))!;
    const saved = await archivedPack(issued);
    expect(archive.counts).toEqual({ writes: 1, duplicates: 0, reads: 1 });
    expect(
      archive.objects.get(
        "/review-test/issued/" +
          order.certificateRef +
          "/" +
          saved.sha256 +
          ".pdf"
      )
    ).toEqual(saved.bytes);
    expect(await packForDelivery(issued)).toEqual(saved.bytes);
    expect(archive.counts).toEqual({ writes: 1, duplicates: 1, reads: 2 });
    archive.corruptRead();
    await expect(packForDelivery(issued)).rejects.toThrow("replica mismatch");
    expect(sha256(testMail.at(-1)!.attachments[0].content)).toBe(saved.sha256);
    await requester.goto(root + "/my-designs");
    await requester
      .getByRole("button", { name: "Download issued PDF" })
      .waitFor();
    await requester.setViewportSize({ width: 360, height: 800 });
    await audit(requester, "Account issued");
    await requester.setViewportSize({ width: 1300, height: 880 });
    const reject = await createPayment(requester, buyer);
    await p.goto(root + "/admin/designs/" + reject.id);
    await button("Reject");
    const reason = "This test submission needs a bespoke assessment.";
    await p.getByLabel("Reason shared with customer").fill(reason);
    await p.getByRole("checkbox").check();
    await button("Reject and refund");
    await p
      .getByText(/Rejected and refunded/)
      .first()
      .waitFor();
    await guest.getByLabel("Design reference").fill(reject.certificateRef);
    await button("Check status", guest);
    await guest.getByText(/Reason for rejection/).waitFor();
    expect(testMail.at(-1)!.text).toContain(reason);
    expect(testMail.at(-1)!.attachments.length).toEqual(0);
    await requester.goto(root + "/admin");
    await requester.getByRole("heading", { name: "Access Denied" }).waitFor();
    expect(await requester.locator("#metrics").count()).toBe(0);
    await p.goto(root + "/admin");
    await p.getByText("Payments completed", { exact: true }).waitFor();
    expect(
      await p.locator('section[aria-labelledby="metrics"] dd').count()
    ).toBe(4);
    await audit(p, "Owner totals");
    await p.setViewportSize({ width: 360, height: 810 });
    await audit(p, "Owner totals on mobile");
    expect(archive.objects.size).toBe(1);
    expect(testMail).toHaveLength(8);
    expect(testMail.filter(m => m.attachments.length)).toHaveLength(1);
    expect(checkouts).toHaveLength(2);
    expect(errors).toEqual([]);
  } finally {
    await b.close();
    http.close();
    fixture.close();
    archive?.close();
    provider?.close();
    smtp.close();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  }
}, 90000);
