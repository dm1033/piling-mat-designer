// Run against the compiled UI and a loopback-only instance. Never points at
// a deployed application or requires a database, login or payment credentials.
import assert from "node:assert/strict";
import { verifyHome, verifyPublicResponses } from "./public-check.mjs";
import { once } from "node:events";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

Object.assign(process.env, {
  NODE_ENV: "production",
  DATABASE_URL: "",
  AUTH_PROVIDER: "disabled",
  STRIPE_MODE: "disabled",
  LIVE_CHECKOUT_ENABLED: "",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  SMTP_HOST: "",
});
const { createApp, serveStatic } = await import("../server/_core/http.ts");
const app = createApp();
serveStatic(app, resolve("dist/public"));
const server = createServer(app).listen(0, "127.0.0.1");
await once(server, "listening");
const origin = `http://127.0.0.1:${server.address().port}`;
process.env.PUBLIC_ORIGIN = origin;
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  await verifyPublicResponses(origin, browser);
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "en-GB",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  const events = [];
  // A same-origin cookie would normally be sent. Counting explicitly omits it.
  await page
    .context()
    .addCookies([{ url: origin, name: "test_only", value: "omit" }]);
  page.on("request", request => {
    if (request.url() === origin + "/api/count") events.push(request);
  });
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", request => {
    if (new URL(request.request().url()).origin === origin)
      return request.continue();
    errors.push("Unexpected external request");
    return request.abort();
  });
  const scan = async label => {
    await page.evaluate(() => document.fonts.ready);
    if (!(await page.evaluate(() => Boolean(window.axe))))
      await page.addScriptTag({ path: axePath });
    const violations = await page.evaluate(async () => {
      const { violations } = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
        },
      });
      return violations.map(v => [v.id, v.nodes.map(n => n.target)]);
    });
    assert.deepEqual(violations, [], label + " accessibility");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      page.viewportSize().width,
      label + " overflow"
    );
  };
  const state = async expected =>
    assert.equal(
      await page.locator(".calc-page").getAttribute("data-state"),
      expected
    );
  const field = id => page.locator("#" + id);
  const cpdProduct = page.waitForResponse(r => r.url().includes("cpd.product"));
  await page.goto(origin + "/cpd?cancelled=true");
  assert.ok((await cpdProduct).ok());
  await page
    .getByText("Online CPD booking is currently unavailable.")
    .waitFor();
  assert.equal(
    await page.locator('#request-form, a[href="#request-form"]').count(),
    0
  );
  assert.equal(
    await page.getByText(/Book & Pay|complete payment below/).count(),
    0
  );
  await page.goto(origin + "/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await scan("Home");
  await verifyHome(page, scan);
  assert.equal(
    await page
      .getByRole("link", { name: /Submit for engineering review/ })
      .count(),
    0
  );
  await page
    .getByRole("link", { name: "Start free calculation", exact: true })
    .first()
    .click();
  await field("cu").waitFor();
  await state("waiting");
  await scan("Empty calculator");
  assert.ok(
    await page
      .locator('[inputmode="decimal"]')
      .evaluateAll(fields => fields.every(f => f.value === ""))
  );
  await page.locator(".calc-dock").click();
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "slopePercent"
  );
  await field("q1k").fill("140");
  await field("q2k").fill("190");
  await field("rigId").selectOption("lb20");
  assert.equal(await field("q1k").inputValue(), "");
  assert.equal(await field("q2k").inputValue(), "");
  await field("rigId").selectOption("");
  // Software fixture from the original design-pack tests, not a benchmark.
  const values = {
    slopePercent: 0,
    cu: 40,
    phiPlatform: 40,
    gammaPlatform: 20,
    W: 0.7,
    L1: 3.6,
    L2: 3.1,
    q1k: 140,
    q2k: 190,
  };
  await field("unusualLoading").selectOption("no");
  for (const [id, value] of Object.entries(values))
    await field(id).fill(String(value));
  await state("pass");
  await page.waitForFunction(
    () =>
      performance
        .getEntriesByType("resource")
        .filter(entry => entry.name.endsWith("/api/count")).length >= 2
  );
  await field("review").waitFor();
  await field("review")
    .getByText(/Online checkout is currently unavailable/)
    .waitFor();
  assert.equal(await field("review").locator("button,form").count(), 0);
  const result = await page.evaluate(async fields => {
    const { calculateDesign } = await import("/engine/br470.mjs");
    return calculateDesign({
      ...fields,
      subgradeType: "cohesive",
      unusualLoading: false,
      useReinforcement: false,
    });
  }, values);
  assert.equal(result.status, "pass");
  assert.match(
    await page.locator("button.calc-number").innerText(),
    new RegExp(String(result.designThicknessMm))
  );
  assert.equal(
    await page.locator(".audit-trail dt").count(),
    result.steps.flatMap(step => step.lines).length
  );
  await page.getByRole("tab", { name: "Cross-section" }).focus();
  for (const length of [values.L1, values.L2]) {
    await page.keyboard.press("ArrowRight");
    assert.ok(
      (await page.locator(".calc-drawing").getAttribute("aria-label")).includes(
        length + " m"
      )
    );
  }
  await page.keyboard.press("Home");
  await page.locator("button.calc-number").click();
  await page.locator(".audit-trail[open]").waitFor();
  await page.locator(".audit-trail details").evaluateAll(elements =>
    elements.forEach(element => {
      element.open = true;
    })
  );
  for (const width of [320, 390, 980, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await scan("Calculation " + width);
  }
  const pdf = await page.pdf({ format: "A4" });
  const extracted = spawnSync("pdftotext", ["-layout", "-", "-"], {
    input: pdf,
    encoding: "utf8",
  });
  if (extracted.error) throw extracted.error;
  assert.equal(extracted.status, 0);
  const sheets = extracted.stdout.split("\f").filter(s => s.trim());
  assert.ok(sheets.length > 1);
  for (const sheet of sheets)
    assert.ok(
      sheet.includes("PRELIMINARY — NOT FOR CONSTRUCTION"),
      "Missing print warning"
    );
  await field("cu").fill("19");
  await state("refuse");
  assert.equal(
    await page.locator("#review,.audit-trail,button.calc-number").count(),
    0
  );
  await scan("Outside scope");
  await field("cu").fill("40");
  await page.getByLabel("Geosynthetic reinforcement").check();
  await state("waiting");
  await field("Tult").fill("30");
  await state("warning");
  await scan("Reinforced");
  assert.deepEqual(
    events.map(request => request.postDataJSON()),
    [{ event: "quote_clicked" }, { event: "calculation_run" }]
  );
  for (const request of events) {
    assert.equal(request.method(), "POST");
    const headers = await request.allHeaders();
    assert.equal(headers.cookie, undefined);
    assert.equal(headers.referer, undefined);
  }
  assert.deepEqual(errors, []);
  console.log(
    `Browser checks passed, including all ${sheets.length} print warnings.`
  );
} finally {
  await browser?.close();
  server.close();
}
