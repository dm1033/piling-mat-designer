import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const dest = "https://bre470-piling-mat-designer.dmtecs.chatgpt.site";
const mail = "mailto:david@temporaryworksconsulting.com?subject=Enquiry";
const current =
  '<a id="bre-buy" href="' +
  mail +
  '">Email calculation to David</a>' +
  '<p>Example — the same engine behind our standalone <a href="https://www.bre470pilingmatdesign.com?utm_campaign=trial">bre470pilingmatdesign.com</a>.</p>' +
  '<script src="/assets/js/bre470design.js?v=4"></script>';
const script = 'button.href="' + mail + '"';
let root: string, source: string, output: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "piling-referrals-"));
  source = join(root, "input");
  output = join(root, "proposal");
  await mkdir(join(source, "assets/js"), { recursive: true });
  await writeFile(
    join(source, "assets/js/stripe-links.js"),
    "const unrelated = {};"
  );
  await writeFile(join(source, "assets/js/bre470design.js"), script);
  await writeFile(join(source, "bre470.html"), current);
  for (const name of [
    "index",
    "pricing",
    "tools",
    "working-platforms",
    "our-platforms",
  ])
    await writeFile(
      join(source, name + ".html"),
      '<a href="https://bre470pilingmatdesign.com/?utm_source=main&amp;utm_medium=referral">Piling mat</a>'
    );
});
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});

const propose = () =>
  spawnSync(
    process.execPath,
    [resolve("ops/prepare-referrals.mjs"), source, output],
    { encoding: "utf8" }
  );
describe("Local referral preview for the email-only calculator", () => {
  it("keeps the calculation and enquiry intact and repairs tagged links", async () => {
    expect(propose().status).toBe(0);
    const page = await readFile(join(output, "bre470.html"), "utf8");
    expect(page).toContain(mail);
    expect(page).toContain("bre470design.js?v=4");
    expect(page).toContain(dest + "/?utm_campaign=trial");
    expect(page).toContain(dest + "/demo/");
    expect(page).toContain(dest + "/piling-mat-checklist.pdf");
    expect(await readFile(join(output, "index.html"), "utf8")).toContain(
      dest + "/?utm_source=main&amp;utm_medium=referral"
    );
    expect(page).not.toContain("bre470pilingmatdesign.com");
    expect(await readFile(join(source, "bre470.html"), "utf8")).toBe(current);
    expect(
      await readFile(join(source, "assets/js/bre470design.js"), "utf8")
    ).toBe(script);
    await expect(
      readFile(join(output, "assets/js/stripe-links.js"))
    ).rejects.toMatchObject({ code: "ENOENT" });
    expect(propose().status).not.toBe(0);
  });
  it("stops before writing if the calculator still offers payment", async () => {
    await writeFile(
      join(source, "assets/js/bre470design.js"),
      script + "; window.STRIPE_LINKS.BRE470_DESIGN_PACK"
    );
    const run = propose();
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("Review the calculator script");
    await expect(readFile(join(output, "bre470.html"))).rejects.toMatchObject({
      code: "ENOENT",
    });
  });
  it("does not guess when the enquiry or promotional copy changes", async () => {
    await writeFile(
      join(source, "bre470.html"),
      current.replace("same engine", "updated calculator")
    );
    expect(propose().status).not.toBe(0);
    await expect(readFile(join(output, "index.html"))).rejects.toMatchObject({
      code: "ENOENT",
    });
  });
});
