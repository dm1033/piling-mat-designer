import assert from "node:assert/strict";
import { publicPages } from "../shared/pages.ts";
import {
  COMPANY,
  FAQ,
  QUOTE_URL,
  SITE,
  TRUSTPILOT_URL,
} from "../shared/service.ts";
import { PRELIMINARY } from "../shared/review.ts";

const referral =
  "?utm_source=temporaryworksconsulting&utm_medium=referral&utm_campaign=bre470design";

export async function verifyPublicResponses(origin, browser) {
  for (const product of ["design", "cpd"]) {
    const response = await fetch(origin + "/api/trpc/" + product + ".product");
    assert.equal(response.status, 200);
    assert.equal((await response.json()).result.data.json.available, false);
  }
  for (const { path } of publicPages) {
    const response = await fetch(origin + path + referral, {
      headers: { "Accept-Encoding": "gzip" },
    });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("content-encoding"), "gzip");
    assert.equal(response.headers.get("set-cookie"), null);
    const html = await response.text();
    assert.ok(
      html.includes('id="root" data-public') && html.includes("<h1"),
      path
    );
    assert.ok(
      html.includes('rel="canonical" href="' + SITE + path + '"'),
      path
    );
    assert.ok(
      !html.includes("utm_campaign=bre470design"),
      "Referral reflected into HTML"
    );
  }
  for (const [path, status] of [
    ["/status", 200],
    ["/payment-success", 200],
    ["/account", 200],
    ["/admin/designs/123", 200],
    ["/blog/missing-article", 404],
    ["/does-not-exist", 404],
  ]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, status, path);
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.doesNotMatch(
      await response.text(),
      /data-public|ld\+json|rel="canonical"|property="og:/
    );
  }
  for (const [path, target] of [
    ["/index.html", "/"],
    ["/calculator/", "/calculator"],
    ["/redeem", "/calculator"],
  ]) {
    const response = await fetch(origin + path + referral, {
      redirect: "manual",
    });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), target + referral);
  }

  const cold = await browser.newPage({ javaScriptEnabled: false });
  try {
    await cold.goto(origin + "/calculator");
    assert.equal(await cold.locator("#unusualLoading").isDisabled(), true);
    assert.equal(await cold.locator("#cu").isDisabled(), true);
    await cold.goto(origin + "/cpd");
    assert.equal(
      await cold.locator("#request-form, form button[type=submit]").count(),
      0
    );
    await cold.goto(origin + "/terms");
    assert.ok((await cold.locator("article").innerText()).includes(COMPANY));
  } finally {
    await cold.close();
  }
}

export async function verifyHome(page, scan) {
  const samples = page.getByRole("group", { name: "Example pack preview" });
  for (const name of ["Calculation", "Risk", "Drawing"]) {
    const button = samples.getByRole("button", { name, exact: true });
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    const sheet = await samples.locator("figure").innerText();
    assert.ok(sheet.includes(PRELIMINARY) && sheet.includes("SAMPLE"));
  }
  for (const [question, answer] of FAQ) {
    const summary = page.getByText(question, { exact: true });
    await summary.click();
    assert.equal(
      await page.getByText(answer, { exact: true }).first().isVisible(),
      true
    );
  }
  await scan("Sample and FAQ");
  assert.equal(
    await page.getByText("View on Trustpilot").getAttribute("href"),
    TRUSTPILOT_URL
  );
  const quote = page.getByRole("link", {
    name: "Need it designed for you? Get a quote",
  });
  assert.equal(await quote.getAttribute("href"), QUOTE_URL);
  // Exercise click reporting without leaving loopback.
  await quote.evaluate(a =>
    a.addEventListener("click", e => e.preventDefault())
  );
  await page.evaluate(() =>
    Object.defineProperty(navigator, "globalPrivacyControl", {
      value: true,
      configurable: true,
    })
  );
  await quote.click();
  await page.evaluate(() => delete navigator.globalPrivacyControl);
  const sent = page.waitForRequest("**/api/count");
  await quote.click();
  await sent;
  for (const [path, heading] of [
    ["/terms", "Paid design pack terms"],
    ["/privacy", "Privacy policy"],
    ["/cookies", "Cookie notice"],
  ]) {
    await page.locator(`.tw-policies [href="${path}"]`).click();
    await page.getByRole("heading", { level: 1, name: heading }).waitFor();
    assert.equal(
      await page.locator("link[rel=canonical]").getAttribute("href"),
      SITE + path
    );
    await scan(heading);
  }
  await page.locator('.tw-tools [href="/status"]').click();
  await page
    .locator('meta[name="robots"][content^="noindex"]')
    .waitFor({ state: "attached" });
  assert.equal(
    await page
      .locator('link[rel=canonical],script[type="application/ld+json"]')
      .count(),
    0
  );
  await page.locator("header .tw-brand").click();
  await page.locator("link[rel=canonical]").waitFor({ state: "attached" });
}
