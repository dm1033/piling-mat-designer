import { readFileSync, existsSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  pageFor,
  pageHead,
  publicPages,
  sitemap,
  structuredData,
  socialImage,
} from "../shared/pages";
import { COMPANY, FAQ, SITE, PRICE_PENCE, VALUE } from "../shared/service";
import { REVIEW_NOTICE } from "../shared/review";
import { pageStatus, renderPage } from "./pages";

const template = `<head><!--site-meta--></head><body><div id="root"></div></body>`;
const asset = (path: string) => "client/public" + new URL(path).pathname;
describe("Search results and sharing", () => {
  it("ships a complete, unique public sitemap and crawl instructions", () => {
    expect(readFileSync("client/public/sitemap.xml", "utf8")).toBe(sitemap());
    expect(readFileSync("client/public/robots.txt", "utf8")).toContain(
      "Sitemap: " + SITE + "/sitemap.xml"
    );
    for (const key of ["path", "title", "description"] as const)
      expect(new Set(publicPages.map(page => page[key])).size).toBe(
        publicPages.length
      );
    expect(sitemap()).not.toMatch(
      /\/(api|admin|my-designs|status|payment-success|cpd-success|account|404|redeem)\b/
    );
  });
  it.each(publicPages)(
    "has one canonical and valid structured data at $path",
    info => {
      const path = info.path;
      const html = renderPage(template, path, { [path]: "PUBLIC" });
      expect(html).toContain("data-public>PUBLIC");
      expect(pageStatus(path)).toBe(200);
      expect(html.match(/<title\b/g)).toHaveLength(1);
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html).toContain('href="' + SITE + path + '"');
      expect(html).toContain('property="og:url" content="' + SITE + path + '"');
      expect(html).toContain(
        'property="og:image" content="' + socialImage(path) + '"'
      );
      const json = JSON.parse(
        html.match(/application\/ld\+json">(.+?)<\/script>/)![1]
      );
      expect(json).toEqual(structuredData(pageFor(path)));
      const graph = json["@graph"];
      const find = (type: string) =>
        graph.find((item: Record<string, unknown>) => item["@type"] === type);
      expect(find("Organization")).toMatchObject({ name: COMPANY });
      expect(existsSync(asset(find("Organization").logo))).toBe(true);
      expect(find("BreadcrumbList").itemListElement.at(-1).item).toBe(
        SITE + path
      );
      if (path.startsWith("/blog/"))
        expect(existsSync(asset(find("Article").image))).toBe(true);
      expect(pageHead(path + "/")).toEqual(pageHead(path));
    }
  );
  it("mirrors the real offer and visible FAQs without ratings or unsupported claims", () => {
    const graph = structuredData(pageFor("/"))!["@graph"];
    expect(pageFor("/").description).toBe(VALUE);
    expect(graph).toContainEqual(
      expect.objectContaining({
        "@type": "Product",
        offers: expect.objectContaining({
          "@type": "Offer",
          price: (PRICE_PENCE / 100).toFixed(2),
          priceCurrency: "GBP",
        }),
      })
    );
    expect(graph).toContainEqual(
      expect.objectContaining({
        "@type": "FAQPage",
        mainEntity: FAQ.map(([name, text]) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text },
        })),
      })
    );
    expect(JSON.stringify(graph)).toContain(REVIEW_NOTICE);
    expect(JSON.stringify(graph)).not.toMatch(
      /aggregateRating|reviewCount|ratingValue|inStock/i
    );
  });
  it("ships two different PNG cards matching the advertised dimensions", () => {
    const cards = new Set(publicPages.map(info => socialImage(info.path)));
    expect(cards.size).toBe(2);
    for (const url of cards) {
      const png = readFileSync(asset(url));
      expect(png.toString("ascii", 1, 4)).toBe("PNG");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    }
  });
  it.each([
    "/status",
    "/account",
    "/my-designs",
    "/payment-success",
    "/cpd-success",
    "/admin",
    "/admin/designs/948120",
    "/404",
    "/blog/not-an-article",
    "/missing/<script>alert(1)</script>",
  ])("omits tags, parameters and bodies for %s", path => {
    const html = renderPage(template, path, {
      [pageFor(path).path]: "SENSITIVE",
    });
    expect(html).toContain("noindex, nofollow");
    expect(html).not.toMatch(
      /canonical|ld\+json|og:|SENSITIVE|948120|alert\(1\)/
    );
    expect(pageStatus(path)).toBe(
      /^\/(404|missing|blog)\b/.test(path) ? 404 : 200
    );
  });
});
