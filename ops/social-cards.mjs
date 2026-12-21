// Optional design task after pnpm build. The deployed app uses the resulting
// committed PNGs and does not need Chromium in its container.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const pages = JSON.parse(readFileSync("dist/public-pages.json", "utf8"));
const asset = (path, mime = "image/webp") =>
  `data:${mime};base64,${readFileSync("client/public/" + path, "base64")}`;
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  const section = pages["/calculator"].match(
    /<svg class="calc-drawing"[\s\S]*?<\/svg>/
  )?.[0];
  if (!section) throw new Error("Build the calculator first");
  for (const name of ["home", "calculator"]) {
    const home = name === "home";
    await page.setContent(`<!doctype html><html lang="en-GB">
      <style>
        @font-face{font-family:Instrument;src:url("${asset("fonts/instrument-sans.woff2", "font/woff2")}");font-weight:400 700;}
        @font-face{font-family:Mono;src:url("${asset("fonts/plex-mono.woff2", "font/woff2")}");font-weight:500;}
        body{margin:0;position:relative;background:#0b192c;isolation:isolate;color:white;font:500 22px Instrument;height:630px;overflow:hidden;}
        section{padding:62px 72px;}
        header{display:flex;align-items:center;gap:18px;font-weight:600;text-transform:uppercase;letter-spacing:.13em;font-size:18px;}
        header img{border-radius:4px;}
        small{display:block;font-weight:500;font-size:14px;color:#d0dae6;margin-top:5px;}
        .brand{margin-top:68px;color:#f1ce90;letter-spacing:.09em;font:500 22px Mono;display:flex;align-items:center;gap:16px;}
        .brand::before{display:block;content:"";width:52px;height:3px;background:currentColor;}
        h1{font:600 94px/1 Instrument;letter-spacing:-.055em;margin:23px 0 42px;}
        p{font-size:28px;color:#a1f1e5;}
        .photo{position:absolute;inset:0 0 0 auto;z-index:-2;width:82%;height:100%;object-fit:cover;}
        .shadow{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#0b192c 22%,rgb(11 25 44 /.88) 36%,transparent 76%);}
        figure{position:absolute;width:565px;right:49px;top:125px;background:white;padding:26px 6px 20px;box-sizing:border-box;border-radius:8px;margin:0;}
        .calc-drawing{width:100%;font-family:Mono;background:radial-gradient(circle,#d1dfdf 1px,transparent 1px) center/14px 14px;}
        figcaption{border-top:1px solid #bac7ce;font:500 17px Mono;text-align:center;letter-spacing:.025em;color:#0b192c;padding-top:17px;margin-top:12px;}
      </style><body>
      ${
        home
          ? '<img class="photo" src="' +
            asset("brand/working-platform.webp") +
            '"><div class="shadow"></div>'
          : "<figure>" +
            section +
            "<figcaption>PRELIMINARY — NOT FOR CONSTRUCTION</figcaption></figure>"
      }
      <section><header><img width="68" height="68" src="${asset("brand/logo.webp")}"><div>Temporary Works<small>Consulting &amp; Design Ltd</small></div></header>
      <div class="brand">BRE470 / ${home ? "WORKING PLATFORMS" : "APPENDIX A"}</div>
      <h1>Piling mat<br>${home ? "designer" : "calculator"}</h1>
      <p>${home ? "Free preliminary calculation" : "With reference to BR 470 (BRE 2004)"}</p>
      </section></body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `client/public/brand/share-${name}.png` });
  }
} finally {
  await browser.close();
}
