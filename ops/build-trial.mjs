// Standalone static build. No session, customer API, payment or issue routes.
import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdir, rm, readFile, writeFile, cp } from "node:fs/promises";
import { basename } from "node:path";
import { createHash } from "node:crypto";

const origin = new URL(
  process.env.TRIAL_ORIGIN ||
    "https://bre470-piling-mat-designer.dmtecs.chatgpt.site"
).origin;
if (!origin.startsWith("https://")) throw Error("TRIAL_ORIGIN must use https");
const out = "dist/trial";
await rm(out, { force: true, recursive: true });
await mkdir(out + "/brand", { recursive: true });
await cp("client/public/fonts", out + "/fonts", { recursive: true });
for (const name of [
  "working-platform",
  "working-platform-640",
  "working-platform-900",
  "logo",
  "david-miller",
]) {
  await cp(
    "client/public/brand/" + name + ".webp",
    out + "/brand/" + name + ".webp"
  );
}
const options = {
  jsx: "automatic",
  bundle: true,
  define: { "process.env.NODE_ENV": '"production"' },
};
const { metafile } = await build({
  ...options,
  entryPoints: ["client/src/trial/browser.tsx", "client/src/trial/trial.css"],
  outdir: out,
  external: ["/fonts/*"],
  entryNames: "[name]-[hash]",
  minify: true,
  metafile: true,
  target: "es2020",
});
if (
  Object.keys(metafile.inputs).some(
    k => k.startsWith("server/") || k.includes("stripe/") || k.includes("trpc/")
  )
)
  throw Error("Unexpected server dependency");
const file = ext =>
  basename(Object.keys(metafile.outputs).find(k => k.endsWith(ext)));
await build({
  ...options,
  platform: "node",
  packages: "external",
  format: "esm",
  entryPoints: ["ops/render-trial.tsx"],
  outfile: "node_modules/.cache/render-trial.mjs",
});
const { render, sample, plot, invitation, tour } = await import(
  "../node_modules/.cache/render-trial.mjs"
);
const emit = (name, body) => writeFile(out + "/" + name, body);
const links = [];
for (const page of ["home", "calculator", "project"]) {
  const folder = page === "home" ? "" : page + "/";
  await mkdir(out + "/" + folder, { recursive: true });
  await emit(
    folder + "index.html",
    render(page, origin, file(".js"), file(".css"))
  );
  links.push("<url><loc>" + origin + "/" + folder + "</loc></url>");
}
// Keep the film off the calculator’s initial network path. Ship only public assets.
await mkdir(out + "/demo", { recursive: true });
for (const asset of [
  "tour.css",
  "tour.js",
  "poster.jpg",
  "chapters.vtt",
  "piling-mat-demo.mp4",
]) {
  await cp("client/src/trial/demo/" + asset, out + "/demo/" + asset);
}
await emit("demo/index.html", tour(origin, file(".css")));
links.push("<url><loc>" + origin + "/demo/</loc></url>");
for (const name of ["piling-mat-checklist.pdf", "piling-mat-guide.pdf"]) {
  await cp("client/src/trial/handouts/" + name, out + "/" + name);
}
await emit(
  "robots.txt",
  "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n"
);
await emit(
  "sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    links.join("") +
    "</urlset>"
);
await emit(
  "healthz",
  JSON.stringify({ status: "ok", mode: "trial", checkout: false }) + "\n"
);
await emit(
  "404.html",
  '<!doctype html><html lang="en-GB"><head><title>Page not found | Piling Mat Designer</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="/' +
    file(".css") +
    '"></head><body><main class="wrap section"><span class="kicker">Temporary Works Consulting &amp; Design</span><h1>Page not found</h1><p>Try the calculator or contact the consultancy for help.</p><p class="actions"><a class="btn dark" href="/#calculator">Free calculator</a><a class="btn secondary" href="https://www.temporaryworksconsulting.com/">Consultancy</a></p></main></body></html>'
);
const css = await readFile("client/src/trial/document.css", "utf8");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const page = await browser.newPage();
  await page.emulateMedia({ media: "print" });
  await page.setContent(
    '<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Sample piling mat design pack | Preliminary only</title><style>' +
      css +
      "</style><body>" +
      sample() +
      "</body></html>"
  );
  const room = await page
    .locator(".paper")
    .evaluateAll(pages =>
      pages.map(p =>
        Math.round(
          p.querySelector("footer").getBoundingClientRect().top -
            p.querySelector(".body").getBoundingClientRect().bottom
        )
      )
    );
  if (room.length !== 5 || Math.min(...room) < 8)
    throw Error("Check sample page clearance " + room);
  const pdf = await page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  });
  await emit("piling-mat-sample.pdf", pdf);
  const plotCSS = await readFile("client/src/trial/plot.css", "utf8");
  await page.setContent(
    '<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Effective track plans and section A–A | A3 sample</title><style>' +
      plotCSS +
      "</style><body>" +
      plot() +
      "</body></html>"
  );
  const overlap = await page.evaluate(() =>
    Math.ceil(
      document.querySelector("section p:last-child").getBoundingClientRect()
        .bottom - document.querySelector("aside").getBoundingClientRect().top
    )
  );
  if (overlap > -5) throw Error("Check A3 schedule clearance " + overlap);
  await emit(
    "piling-mat-drawing-a3.pdf",
    await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
    })
  );
  const artwork = async name =>
    "data:image/webp;base64," +
    (await readFile(out + "/brand/" + name + ".webp")).toString("base64");
  const flyer = invitation(
    origin,
    await artwork("logo"),
    await artwork("working-platform-900")
  );
  const inviteCSS = await readFile("client/src/trial/invitation.css", "utf8");
  await page.setContent(
    '<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Try the piling mat calculator | Contractor invitation</title><style>' +
      inviteCSS +
      "</style><body>" +
      flyer +
      "</body></html>"
  );
  const space = await page.evaluate(async () => {
    await Promise.all([...document.images].map(x => x.decode()));
    const box = q => document.querySelector(q).getBoundingClientRect();
    return [
      box(".hero").bottom - box(".hero a").bottom,
      box("footer").top - box("aside").bottom,
      box("article").bottom - box("footer").bottom,
    ];
  });
  if (Math.min(...space) < 6) throw Error("Check invitation spacing " + space);
  await emit(
    "piling-mat-invitation.pdf",
    await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
    })
  );
  console.log("Invitation clearances", space);
  console.log(
    "Sample sheet clearances",
    room,
    "SHA256",
    createHash("sha256").update(pdf).digest("hex")
  );
} finally {
  await browser.close();
}
console.log(out + " ready for " + origin);
