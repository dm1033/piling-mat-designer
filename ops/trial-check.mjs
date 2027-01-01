import express from "express";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { once } from "node:events";

const app = express();
app.use(express.static("dist/trial"));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const dir = process.env.TRIAL_SHOTS || "node_modules/.cache/trial-check";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const errors = [],
  violations = [];
try {
  const context = await browser.newContext({ acceptDownloads: true });
  await context.addInitScript({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => {
    if (m.type() === "error") errors.push(m.text().slice(0, 220));
  });
  page.on("request", r => {
    if (!r.url().startsWith(url + "/") && !r.url().startsWith("blob:"))
      errors.push("Unexpected outbound request");
    if (r.method() !== "GET") errors.push("Unexpected mutation");
  });
  const shot = async name => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: dir + "/" + name + ".png", fullPage: true });
  };
  async function audit(name) {
    const a = await page.evaluate(async () =>
      (
        await window.axe.run({
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
          },
        })
      ).violations.map(v => [
        v.id,
        v.nodes.slice(0, 3).map(n => n.target.join(" ")),
      ])
    );
    if (a.length) violations.push([name, a]);
  }
  const fits = async label => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.equal(overflow, 0, "Viewport overflow at " + label);
  };
  const button = (label, root = page) =>
    root.getByRole("button", { name: label, exact: true });
  // Simulate the clipboard only, never invoke the visitor’s local email app.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async value => {
          window.copiedLinks = value;
        },
      },
    });
  });
  for (const width of [1440, 1024, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 920 });
    await page.goto(url + "/", { waitUntil: "networkidle" });
    await fits(width);
    assert.equal(await page.locator('.hero a[href="/demo/"]').count(), 1);
    if ([1440, 390, 320].includes(width)) await shot("home-" + width);
    if ([1440, 390].includes(width)) await audit("home-" + width);
  }
  await page.locator('.hero a[href="/demo/"]').click();
  await page.waitForURL(url + "/demo/");
  await page.waitForLoadState("networkidle");
  for (const width of [320, 390, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 920 });
    await fits("demo " + width);
    if ([320, 390, 820, 1440].includes(width)) await shot("demo-" + width);
    if ([390, 1440].includes(width)) await audit("demo-" + width);
  }
  const canonical = new URL(
    await page.locator('link[rel="canonical"]').getAttribute("href")
  );
  assert.equal(canonical.pathname, "/demo/");
  const base = canonical.origin;
  await button("Copy both links").click();
  const links = [base + "/calculator/", base + "/demo/"];
  const letter = new URL(
    await page.locator('a[href^="mailto:?"]').getAttribute("href")
  ).searchParams.get("body");
  const copied = await page.evaluate(() => window.copiedLinks);
  for (const link of links)
    assert.ok(letter.includes(link) && copied.includes(link));
  assert.equal(await page.locator('a[href="/project/"]').count(), 1);
  const media = await fetch(url + "/demo/piling-mat-demo.mp4");
  assert.match(media.headers.get("content-type"), /video\/mp4/);
  const mp4 = Buffer.from(await media.arrayBuffer());
  assert.equal(mp4.subarray(4, 8).toString(), "ftyp");
  assert.ok(mp4.indexOf("moov") < mp4.indexOf("mdat"));
  const video = page.locator("video");
  if (await video.evaluate(v => v.canPlayType("video/mp4"))) {
    await button("Play 45-second demo").click();
    await page.waitForFunction(
      () => document.querySelector("video").currentTime > 0.1
    );
    assert.equal(await video.evaluate(v => v.duration), 45);
    assert.equal(await video.evaluate(v => v.videoWidth), 1440);
    await page.locator('[data-time="32"]').click();
    await page.waitForFunction(() => {
      const movie = document.querySelector("video");
      return movie.currentTime >= 32 && movie.readyState >= 2 && !movie.seeking;
    });
    await video.evaluate(v => v.pause());
    assert.ok(await video.evaluate(v => v.currentSrc.startsWith("blob:")));
    assert.equal(
      await page.locator(".jump [aria-current]").getAttribute("data-time"),
      "32"
    );
    await page.locator('[data-time="4"]').click();
    await page.waitForFunction(() => {
      const movie = document.querySelector("video");
      return (
        movie.currentTime >= 4 &&
        movie.currentTime < 10 &&
        movie.readyState >= 2 &&
        !movie.seeking
      );
    });
    await video.evaluate(v => v.pause());
  } else {
    assert.ok(await page.locator("#no-video").isVisible());
  }
  await page.locator('a[href="#transcript"]').first().click();
  assert.equal(await page.locator("#transcript").getAttribute("open"), "");
  await audit("transcript");
  await page.setViewportSize({ width: 1280, height: 890 });
  await page.goto(url + "/calculator/", { waitUntil: "networkidle" });
  await shot("calculator");
  const calc = page.locator("#calculator");
  assert.match(await calc.innerText(), /300 mm/);
  await button("Granular").click();
  assert.match(await calc.innerText(), /Bespoke assessment required/i);
  await button("Load set B").click();
  assert.match(await calc.innerText(), /Calculation audit trail/);
  const trail = calc.locator(".workbench .audit-trail");
  assert.equal(await trail.locator("details").count(), 0);
  await trail.locator("> summary").click();
  await trail.locator("details summary").first().click();
  await trail.locator("details[open] dd").first().waitFor();
  assert.match(await trail.innerText(), /PRELIMINARY/);
  await trail.locator("> summary").click();
  await button("Reinforced").click();
  assert.match(await calc.innerText(), /Verify the reinforcement/);
  await button("Load case 2", calc).click();
  assert.equal(await page.locator("dialog svg.sheet").count(), 0);
  await button("Enlarge drawing", calc).click();
  assert.equal(await page.getByRole("dialog").count(), 1);
  const enlarged = page.getByRole("dialog").locator("svg.sheet");
  await enlarged.waitFor();
  assert.match(await enlarged.getAttribute("aria-label"), /Load case 2/);
  await audit("enlarged");
  await page.keyboard.press("Escape");
  await enlarged.waitFor({ state: "detached" });
  await button("Enlarge drawing", calc).click();
  await enlarged.waitFor();
  await button("Close drawing", page.getByRole("dialog")).click();
  await enlarged.waitFor({ state: "detached" });
  await button("Reset", calc).click();
  await page.getByRole("link", { name: "Your project", exact: true }).click();
  const field = n => page.locator('[name="' + n + '"]');
  const fill = async values => {
    for (const [k, v] of Object.entries(values)) await field(k).fill(v);
  };
  await field("rigId").selectOption("lb16");
  assert.equal(await field("W").inputValue(), "0.6");
  await fill({ q1k: "140", q2k: "190" });
  await field("rigId").selectOption("lb20");
  assert.equal(await field("q1k").inputValue(), "");
  assert.equal(await field("q2k").inputValue(), "");
  await field("rigId").selectOption("");
  await fill({ W: "0.7", L1: "3.6", L2: "3.1", q1k: "140", q2k: "190" });
  await shot("project");
  await audit("plant");
  await button("Continue to ground data").click();
  await fill({
    slopePercent: "11",
    cu: "40",
    phiPlatform: "40",
    gammaPlatform: "20",
  });
  await field("unusualLoading").selectOption("no");
  assert.match(await calc.innerText(), /Bespoke assessment required/);
  await field("slopePercent").fill("0");
  await button("Add project details").click();
  await fill({
    name: "Test Engineer",
    company: "Test Site Ltd",
    email: "fixture@example.test",
    project: "P1",
    location: "Test site",
    configuration: "Test rig",
    loading: "Load report A",
    ground: "GI A",
    layout: "Plan A",
    material: "Spec A",
  });
  await page.getByRole("checkbox").check();
  await button("Prepare free enquiry").click();
  const ready = page.locator(".handoff");
  await ready.waitFor();
  const body = await ready.locator("pre").textContent();
  assert.ok(
    body.includes("PRELIMINARY — NOT FOR CONSTRUCTION") &&
      !body.includes("300 mm")
  );
  const href = await ready
    .getByRole("link", { name: "Open email to David" })
    .getAttribute("href");
  assert.ok(
    href.startsWith("mailto:david@temporaryworksconsulting.com?subject=")
  );
  assert.ok(new URL(href).searchParams.get("body").includes("Load report A"));
  const dl = page.waitForEvent("download");
  await button("Save brief").click();
  const path = await (await dl).path();
  const text = await readFile(path, "utf8");
  assert.equal(text.replaceAll("\r\n", "\n"), body.replaceAll("\r\n", "\n"));
  await audit("enquiry");
  await shot("enquiry");
  await page.pdf({
    path: dir + "/enquiry.pdf",
    format: "A4",
    printBackground: true,
  });
  await page.setViewportSize({ width: 320, height: 770 });
  await fits("brief 320");
  await button("Edit details").click();
  await fits("details 320");
  await button("Back").click();
  await fits("ground 320");
  await button("Back").click();
  await fits("plant 320");
  await page.goto(url + "/project/", { waitUntil: "networkidle" });
  assert.equal(await field("q1k").inputValue(), "");
  assert.deepEqual(
    await page.evaluate(() => [
      localStorage.length,
      sessionStorage.length,
      document.cookie,
    ]),
    [0, 0, ""]
  );
  assert.equal((await fetch(url + "/api/stripe/webhook")).status, 404);
  for (const name of [
    "piling-mat-sample.pdf",
    "piling-mat-drawing-a3.pdf",
    "piling-mat-invitation.pdf",
    "piling-mat-checklist.pdf",
    "piling-mat-guide.pdf",
  ]) {
    const res = await fetch(url + "/" + name);
    assert.equal(res.status, 200);
    assert.equal(
      Buffer.from(await res.arrayBuffer())
        .subarray(0, 5)
        .toString(),
      "%PDF-"
    );
    assert.ok((await page.locator('a[href="/' + name + '"]').count()) > 0);
  }
  for (const resource of [
    "contractor-tracker.xlsx",
    "launch-handover.zip",
    "sales-kit.zip",
    "sales/",
    "desk/",
    "admin/",
  ]) {
    assert.equal((await fetch(url + "/" + resource)).status, 404);
  }
  assert.equal((await (await fetch(url + "/healthz")).json()).checkout, false);
  assert.deepEqual(errors, []);
  assert.deepEqual(violations, []);
  console.log(
    "Trial passed: 5 widths, demo and share links, example states, drawing, enquiry, local data, checkout isolation and WCAG scans."
  );
} finally {
  await browser.close();
  server.close();
  if (errors.length || violations.length)
    console.log(
      JSON.stringify({ errors: errors.slice(0, 4), violations }).slice(0, 1200)
    );
}
