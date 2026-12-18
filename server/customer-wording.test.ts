/**
 * Customer-facing wording, while issuance is held.
 *
 * The public pages used to sell an instantly issued, signed, "BR 470
 * compliant" certificate for a fixed price. None of that is true while the
 * release interlock stands: nothing can be issued, the checkout is closed and
 * the calculation method is not verified. These tests fail if that wording
 * comes back while the checkout is closed.
 *
 * They are a tripwire for known phrases, not a review of the copy.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isPaidDesignCheckoutOpen } from "./issuance-hold";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

/** Everything a visitor or a search engine reads before signing in. */
const PUBLIC_FILES = [
  "client/index.html",
  "client/public/manifest.json",
  "client/src/pages/Home.tsx",
  "client/src/pages/ForContractors.tsx",
  "client/src/pages/Partner.tsx",
  "client/src/pages/Blog.tsx",
  "client/src/pages/BlogArticle.tsx",
  "client/src/pages/CPD.tsx",
  "client/src/data/blog-articles.ts",
];

const WITHDRAWN: [string, RegExp][] = [
  ["a price for the design pack", /£\s?299|299\.99/],
  ["a pack offered as in stock", /InStock/],
  ["a star rating", /aggregateRating/],
  ["certification on payment", /certify for|certified design|fully certified|BRE470 certified/i],
  ["a signed certificate", /signed (check )?certificate|signed,? BRE470|personally signed|signed by David Miller/i],
  ["a compliance claim", /BR ?E? ?470[ -]compliant|BRE470 & BS 5975 compliant|full compliance|fully compliant|compliant design certificate/i],
  ["instant or same-day delivery", /instant(ly)? (delivery|digital|results|procurement)|delivered instantly|same[- ]day|in under 2 minutes|2 minutes away/i],
  ["a saving against consultancy fees", /save 50|50[-–]70%/i],
  ["rig pressures filled in from a list", /pressures auto-filled|loading values pre-loaded/i],
  ["checking your own design", /check your own/i],
];

describe("customer-facing wording while the checkout is closed", () => {
  it("is being checked against a closed checkout", () => {
    // When the checkout is deliberately opened this file must be revisited,
    // together with the copy, in the same reviewed change.
    expect(isPaidDesignCheckoutOpen()).toBe(false);
  });

  for (const file of PUBLIC_FILES) {
    it(`${file} carries none of the withdrawn claims`, () => {
      const text = read(file);
      const found = WITHDRAWN.filter(([, pattern]) => pattern.test(text)).map(([what]) => what);
      expect(found).toEqual([]);
    });
  }

  it("the home page says what the calculator is and that packs are not on sale", () => {
    const home = read("client/src/pages/Home.tsx");
    expect(home).toMatch(/not checked by an engineer and are not a design/);
    expect(home).toMatch(/cannot be bought online at present/);
    expect(home).toMatch(/issued only after an engineer has checked and approved/);
  });

  it("the structured data is valid and offers nothing for sale", () => {
    const html = read("client/index.html");
    const blocks = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)).map(m => JSON.parse(m[1]));
    expect(blocks.map(b => b["@type"]).sort()).toEqual(["FAQPage", "Organization", "WebApplication"]);
    const paid = blocks.flatMap(b => (b.offers ? [b.offers] : [])).filter(o => Number(o.price) > 0);
    expect(paid).toEqual([]);
  });

  it("the pack email does not describe a signed certificate or thank anyone for a purchase", () => {
    const email = read("server/email.ts");
    expect(email).not.toMatch(/signed check certificate|Thank you for your purchase|official design record/i);
  });
});
