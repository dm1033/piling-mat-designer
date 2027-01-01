import express from "express";
import { chromium } from "playwright";
import { createRequire } from "node:module";
import { once } from "node:events";
import { readFile, mkdir, access } from "node:fs/promises";
import assert from "node:assert/strict";
import { calculateDesign } from "../shared/bre470-calc.ts";
import { example } from "../client/src/trial/brief.ts";
import { observed, quantities } from "../client/src/desk/comparison.ts";

const app = express();
app.use(express.static("dist/trial"));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const dir = process.env.TRIAL_SHOTS || "node_modules/.cache/desk-check";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const problems = [];
try {
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.addInitScript({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5500);
  const click = async name =>
    page.getByRole("button", { name, exact: true }).click();
  const field = name => page.locator('[name="' + name + '"]');
  const fill = async obj => {
    for (const [k, v] of Object.entries(obj)) await field(k).fill(v);
  };
  await page.goto(url + "/project/", { waitUntil: "networkidle" });
  await fill({ W: "0.7", L1: "3.6", L2: "3.1", q1k: "140", q2k: "190" });
  await click("Continue to ground data");
  await fill({
    slopePercent: "0",
    cu: "40",
    phiPlatform: "40",
    gammaPlatform: "20",
  });
  await field("unusualLoading").selectOption("no");
  await click("Add project details");
  await fill({
    name: "Test Engineer",
    company: "Test Site Ltd",
    email: "fixture@example.test",
    project: "P1",
    location: "Synthetic site",
    configuration: "Example rig",
    loading: "Load sheet A",
    ground: "GI A",
    layout: "Layout A",
    material: "Spec 1",
  });
  await page.getByRole("checkbox").check();
  await click("Prepare free enquiry");
  const save = async name => {
    const dl = page.waitForEvent("download");
    await click(name);
    return (await dl).path();
  };
  const file = await save("Save brief");

  const desk = express();
  desk.use(express.static("dist/desk"));
  const privateServer = desk.listen(0, "127.0.0.1");
  await once(privateServer, "listening");
  try {
    const base = "http://127.0.0.1:" + privateServer.address().port;
    const check = async name => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        ),
        0,
        name + " width"
      );
      const issues = await page.evaluate(async () =>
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
      if (issues.length) problems.push([name, issues]);
      await page.screenshot({
        path: dir + "/" + name + ".png",
        fullPage: true,
      });
    };
    page.on("pageerror", e => problems.push(e.message));
    page.on("request", r => {
      if (
        r.method() !== "GET" ||
        (!r.url().startsWith(base + "/") && !r.url().startsWith("blob:"))
      )
        problems.push("Unexpected request");
    });
    await page.goto(base, { waitUntil: "networkidle" });
    await check("desk");
    await page.getByLabel("Enquiry text").fill("Malformed brief, no id");
    await click("Read enquiry");
    await page.getByRole("alert").waitFor();
    const upload = async path =>
      page.locator('input[type="file"]:visible').setInputFiles(path);
    await upload(file);
    await page.locator(".working").waitFor();
    assert.match(await page.locator(".working").innerText(), /300 mm/);
    assert.match(await page.locator(".working").innerText(), /PRELIMINARY/);
    await page
      .getByLabel("Design basis and records")
      .fill("Synthetic evidence note");
    await page
      .getByLabel("Private notes")
      .fill("Do not include me in an export");
    await check("desk-review");
    const draft = await readFile(await save("Save draft sections"), "utf8");
    assert.ok(
      !draft.includes("Do not include me") &&
        draft.includes("Synthetic evidence note") &&
        draft.includes("PRELIMINARY")
    );
    const json = await save("Save working file");
    await click("Close");
    await upload(json);
    assert.equal(
      await page.getByLabel("Private notes").inputValue(),
      "Do not include me in an export"
    );
    await page.setViewportSize({ width: 360, height: 760 });
    await check("desk-phone");
    await click("Contractor invitations");
    await check("desk-invite-phone");
    const has = await access("dist/desk/contractor-tracker.xlsx").then(
      () => true,
      () => false
    );
    if (has) {
      assert.equal(
        await page
          .getByRole("link", { name: "Contractor tracker" })
          .getAttribute("href"),
        "/contractor-tracker.xlsx"
      );
      await page.getByLabel("Suggested first group").selectOption({ index: 2 });
      assert.match(
        await page.locator(".resources:visible pre").innerText(),
        /£300\.00/
      );
    }
    await page.getByRole("combobox", { name: "Message" }).selectOption("post");
    assert.match(
      await page.locator(".resources:visible pre").innerText(),
      /#TemporaryWorks/
    );
    for (const kind of ["intro", "follow", "post"]) {
      await page.getByRole("combobox", { name: "Message" }).selectOption(kind);
      const text = await page.locator(".resources:visible pre").innerText();
      assert.ok(text.includes("/demo/") && text.includes("/calculator/"));
      assert.doesNotMatch(text, /review-desk|sales-kit\.zip/i);
    }
    const sales = await access("dist/desk/sales-kit.zip").then(
      () => true,
      () => false
    );
    assert.equal(
      await page.locator('a[href="/sales/"]').count(),
      sales ? 1 : 0
    );
    if (sales) {
      const d = page.waitForEvent("download");
      await page.getByRole("link", { name: "Private ZIP" }).click();
      assert.ok(
        (await readFile(await (await d).path())).equals(
          await readFile("dist/desk/sales-kit.zip")
        )
      );
    }
    await click("Release checks");
    await check("desk-checks-phone");
    const offer = page.getByRole("link", { name: "Download site handover" });
    const handover = "dist/desk/launch-handover.zip";
    if (
      await access(handover).then(
        () => true,
        () => false
      )
    ) {
      const d = page.waitForEvent("download");
      await offer.click();
      const downloaded = await readFile(await (await d).path());
      assert.equal(downloaded.subarray(0, 2).toString(), "PK");
      assert.deepEqual(downloaded, await readFile(handover));
    } else assert.equal(await offer.count(), 0);
    await click("Worked examples");
    await check("desk-comparison-phone");
    // Loopback the existing software fixture solely to test the UI and
    // storage. It is NOT one of David's independent examples.
    const input = example(false, false, false);
    const result = calculateDesign(input);
    assert.notEqual(result.status, "refuse");
    await fill({
      "example-source": "TEST Loopback only",
      "example-preparedBy": "Synthetic",
      "example-revision": "TEST",
    });
    for (const [k, v] of Object.entries(input)) {
      if (k === "subgradeType" || k === "useReinforcement") continue;
      if (typeof v === "boolean")
        await field("example-" + k).selectOption(v ? "yes" : "no");
      else await field("example-" + k).fill(String(v));
    }
    for (const k of quantities)
      await field("expected-" + k).fill(String(observed(result, k)));
    await click("Compare values");
    await page.locator(".matrix").waitFor();
    assert.equal(await page.locator(".matrix td.changed").count(), 0);
    await check("desk-results-phone");
    const saved = await save("Save comparison");
    await field("expected-final").fill(String(observed(result, "governing")));
    assert.equal(await page.locator(".matrix").count(), 0);
    await click("Compare values");
    assert.equal(await page.locator(".matrix td.changed").count(), 1);
    await page.getByLabel("Load comparison JSON").setInputFiles(saved);
    await click("Replace and recalculate");
    assert.equal(await page.locator(".matrix td.changed").count(), 0);
    await page.setViewportSize({ width: 1280, height: 855 });
    await check("desk-comparison");
    await click("Clear case");
    await click("Confirm clear");
    assert.equal(await field("expected-final").inputValue(), "");
    await click("Project review");
    await click("Close");
    await click("Try a sample");
    await page.getByRole("heading", { name: "Training example" }).waitFor();
    assert.deepEqual(
      await page.evaluate(() => [
        localStorage.length,
        sessionStorage.length,
        document.cookie,
      ]),
      [0, 0, ""]
    );
    assert.deepEqual(problems, []);
    console.log(
      "Desk passed: public brief imported, invalid copy refused, file restored, private notes withheld, no customer upload, mobile and desktop WCAG scans."
    );
  } finally {
    privateServer.close();
  }
} finally {
  await browser.close();
  server.close();
  if (problems.length) console.log(JSON.stringify(problems).slice(0, 500));
}
