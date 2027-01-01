// Separate, owner-only static application. Never copy this output to the trial.
import { build } from "esbuild";
import { cp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
const out = "dist/desk";
const contacts = process.env.DESK_ROUTES
  ? JSON.parse(await readFile(process.env.DESK_ROUTES, "utf8"))
  : [];
if (
  !Array.isArray(contacts) ||
  contacts.some(c => !c.url.startsWith("https://") || !c.company)
)
  throw Error("Invalid contractor list");
await rm(out, { recursive: true, force: true });
await mkdir(out + "/brand", { recursive: true });
await cp("client/public/fonts", out + "/fonts", { recursive: true });
await cp("client/public/brand/logo.webp", out + "/brand/logo.webp");
if (process.env.DESK_WORKBOOK)
  await cp(process.env.DESK_WORKBOOK, out + "/contractor-tracker.xlsx");
if (process.env.DESK_HANDOVER)
  await cp(process.env.DESK_HANDOVER, out + "/launch-handover.zip");
// A pre-built, owner-only directory. Never include the contact or sales files
// in build-trial. Its other contents (letters, reports, tests) stay offline.
const sales = process.env.DESK_SALES;
if (sales) {
  if (!process.env.DESK_WORKBOOK)
    throw Error("Supply DESK_WORKBOOK with the private sales materials");
  await mkdir(out + "/sales", { recursive: true });
  for (const item of [
    "index.html",
    "sales.css",
    "sales.js",
    "sales-playbook.pdf",
    ...Array.from({ length: 6 }, (_, i) => "slide-" + (i + 1) + ".png"),
  ]) {
    await cp(join(sales, item), out + "/sales/" + item);
  }
  await cp(join(sales, "sales-kit.zip"), out + "/sales-kit.zip");
}
const { metafile } = await build({
  entryPoints: ["client/src/desk/Desk.tsx", "client/src/desk/desk.css"],
  outdir: out,
  bundle: true,
  jsx: "automatic",
  target: "es2020",
  minify: true,
  metafile: true,
  external: ["/fonts/*"],
  entryNames: "desk-[hash]",
  define: {
    "process.env.NODE_ENV": '"production"',
    __CONTACTS__: JSON.stringify(contacts),
    __HAS_TRACKER__: JSON.stringify(!!process.env.DESK_WORKBOOK),
    __HAS_HANDOVER__: JSON.stringify(!!process.env.DESK_HANDOVER),
    __HAS_SALES__: JSON.stringify(!!sales),
  },
});
if (
  Object.keys(metafile.inputs).some(
    k => k.startsWith("server/") || k.includes("stripe/") || k.includes("trpc/")
  )
)
  throw Error("Unexpected server dependency");
const asset = ext =>
  basename(Object.keys(metafile.outputs).find(k => k.endsWith(ext)));
const page =
  '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; img-src \'self\' data:; object-src \'none\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>David Miller | Piling mat review desk</title><link rel="icon" href="/brand/logo.webp"><link rel="stylesheet" href="/' +
  asset(".css") +
  '"></head><body><noscript>Enable JavaScript to read an enquiry locally.</noscript><div id="app"></div><script defer src="/' +
  asset(".js") +
  '"></script></body></html>';
await writeFile(out + "/index.html", page);
await writeFile(out + "/robots.txt", "User-agent: *\nDisallow: /\n");
console.log("Private working files only. Configure owner-only hosting.");
