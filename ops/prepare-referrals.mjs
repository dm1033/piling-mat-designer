// Run against a disposable local export of the consultancy site. This never
// fetches, deploys or edits the input. It emits changed files only.
import { readFile, writeFile, mkdir, readdir, lstat } from "node:fs/promises";
import { join, resolve, dirname, relative, isAbsolute } from "node:path";
const [, , source, output] = process.argv;
if (!source || !output)
  throw Error(
    "Usage: node prepare-referrals.mjs SITE_EXPORT EMPTY_OUTPUT_PATH"
  );
const root = resolve(source),
  out = resolve(output);
const rel = relative(root, out);
if (!isAbsolute(rel) && !/^\.\.(?:[\\/]|$)/.test(rel))
  throw Error("Choose an output directory outside the export.");
const trial = "https://bre470-piling-mat-designer.dmtecs.chatgpt.site";
const referral =
  trial +
  "/?utm_source=temporaryworksconsulting&amp;utm_medium=referral&amp;utm_campaign=bre470design";
const pages = [
  "bre470.html",
  "index.html",
  "tools.html",
  "pricing.html",
  "our-platforms.html",
  "working-platforms.html",
];
const config = "assets/js/stripe-links.js";
const contents = new Map();
const sourceNames = (await readdir(root, { withFileTypes: true }))
  .filter(x => x.isFile() && x.name.endsWith(".html"))
  .map(x => x.name);
if (pages.some(f => !sourceNames.includes(f)))
  throw Error(
    "This is not the current site export. Do not deploy a partial or older repository."
  );
for (const file of [...sourceNames, config]) {
  const src = join(root, file);
  if (!(await lstat(src)).isFile())
    throw Error("Expected regular local files.");
  const s = await readFile(src, "utf8");
  if (s.includes("\uFFFD")) throw Error("Use the UTF-8 source.");
  contents.set(file, s);
}
function exactlyOne(str, re, value) {
  if (Array.from(str.matchAll(re)).length !== 1)
    throw Error(
      "Unexpected page structure. Compare the current source before making any changes."
    );
  return str.replace(re, () => value);
}
const target = contents.get("bre470.html");
const purchase = target.match(
  /<a [^>]*id="bre-buy"[^>]*?data-fallback-href="(https:\/\/buy\.stripe\.com\/[A-Za-z0-9_-]+)"/
)?.[1];
const legacy =
  purchase &&
  target.includes('data-stripe="BRE470_DESIGN_PACK"') &&
  contents.get(config).includes('BRE470_DESIGN_PACK:"' + purchase + '"');
const emailOnly =
  !purchase &&
  target.includes(
    'id="bre-buy" href="mailto:david@temporaryworksconsulting.com?subject='
  ) &&
  !/BRE470_DESIGN_PACK|buy\.stripe\.com|checkout\.stripe\.com/i.test(target) &&
  !contents.get(config).includes("BRE470_DESIGN_PACK");
if (!legacy && !emailOnly)
  throw Error(
    "Unrecognised piling mat enquiry or payment configuration. Check the current source."
  );
if (emailOnly) {
  const script = join(root, "assets/js/bre470design.js");
  if (!(await lstat(script)).isFile()) throw Error("Missing calculator script");
  const js = await readFile(script, "utf8");
  if (
    !js.includes("mailto:david@temporaryworksconsulting.com") ||
    /STRIPE_LINKS|BRE470_DESIGN_PACK|buy\.stripe\.com|checkout\.stripe\.com|\uFFFD/i.test(
      js
    )
  )
    throw Error("Review the calculator script before updating its referrals.");
}
const service = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Piling mat design and review",
  description:
    "Try the preliminary example free. The £300.00 standard pack requires David Miller’s project check and includes calculations, drawings, RAMS and an inspection and test plan.",
  provider: {
    "@type": "Organization",
    name: "Temporary Works Consulting & Design Ltd",
  },
  url: "https://www.temporaryworksconsulting.com/bre470.html",
};
const content =
  '<section id="tool-start" class="section"><div class="container split">' +
  "<div><h2>Try a free example</h2><p>Explore the two tracked plant load cases, compare platform options and read the calculation steps with reference to BR 470 (BRE 2004).</p>" +
  '<div class="btn-row"><a class="btn btn-primary" href="' +
  referral +
  '#calculator">Free calculator</a> <a class="btn btn-ghost" href="' +
  trial +
  '/demo/">Watch the 45-second demo</a> <a class="btn btn-ghost" href="' +
  trial +
  '/piling-mat-sample.pdf">View sample PDF</a> <a class="btn btn-ghost" href="' +
  trial +
  '/piling-mat-drawing-a3.pdf">A3 drawing</a></div>' +
  "<p><strong>PRELIMINARY — NOT FOR CONSTRUCTION</strong></p><p>The method still needs independent verification. Results are subject to project-specific ground investigation and verified plant loads.</p></div>" +
  '<div class="panel"><h2>Request a design pack</h2><p>Prepare an enquiry free. David Miller CEng MSc confirms scope, fee and timing before work starts. The standard £300.00 pack covers one project and one agreed plant configuration.</p>' +
  '<ul class="ticks"><li>Calculation record with both effective load cases</li><li>Dimensioned plans and section</li><li>Risk assessment and method statement (RAMS)</li><li>Inspection and test plan (ITP)</li></ul>' +
  "<p>David must check the evidence and authorise the revision before issue. The design requires competent review under the project temporary works procedure. A Working Platform Certificate must be signed before plant is accepted onto the platform.</p>" +
  '<a class="btn btn-primary" href="' +
  referral +
  '#project">Prepare a free enquiry</a><p>Online checkout is disabled.</p></div></div></section>';
function replacePage(s) {
  s = exactlyOne(
    s,
    /<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"Product","name":"BRE470[^<]+<\/script>/g,
    '<script type="application/ld+json">' +
      JSON.stringify(service) +
      "</script>"
  );
  s = exactlyOne(
    s,
    /<p class="lead">A preliminary working platform calculator[^]*?<\/p>/g,
    '<p class="lead">Explore a free example and send a project brief to David Miller for an engineering check. The standard pack costs £300.00. No payment is collected online.</p>'
  );
  s = exactlyOne(
    s,
    /<section id="tool-start" class="section">[^]*?(?=<!-- Folded in from the former \/bre470 gateway page)/g,
    content + "\n"
  );
  s = exactlyOne(
    s,
    /<script src="\/assets\/js\/bre470design\.js[^"]*"><\/script>/g,
    ""
  );
  s = s
    .replace(
      /<script src="\/assets\/js\/stripe-links\.js[^"]*" defer><\/script>/g,
      ""
    )
    .replaceAll(
      "BRE470 Piling Mat Calculator — Preliminary Thickness, Reviewed Design Packs",
      "Piling Mat Designer | Free Example and £300.00 Review"
    )
    .replace(
      /content="BRE470 piling mat calculator [^"]*"/g,
      'content="Free piling mat example and enquiry. The £300.00 pack includes David Miller’s engineering check, drawings, RAMS and an ITP."'
    )
    .replace(
      "Design a piling mat <span aria-hidden=",
      "Try the example <span aria-hidden="
    );
  if (
    /bre-buy|BRE470_DESIGN_PACK|buy\.stripe\.com|<script [^>]*bre470design\.js/.test(
      s
    )
  )
    throw Error("Old payment controls remain. Stop.");
  return s;
}
const changes = [];
for (const [file, original] of contents) {
  let s = original;
  if (file === config) {
    if (emailOnly) continue;
    // Match one specific, previously bound product. Leave all other payment routes alone.
    s = exactlyOne(
      s,
      /BRE470_DESIGN_PACK:"https:\/\/buy\.stripe\.com\/[A-Za-z0-9_-]+"/g,
      'BRE470_DESIGN_PACK:""'
    );
  } else {
    if (file === "bre470.html") {
      if (legacy) s = replacePage(s);
      else {
        // Preserve the current calculator, contact button and campaign query.
        s = exactlyOne(
          s,
          / — the same engine behind our standalone (?=<a href="https:\/\/www\.bre470pilingmatdesign\.com\?)/g,
          ". Try the "
        );
        s = exactlyOne(
          s,
          />bre470pilingmatdesign\.com<\/a>\.<\/p>/g,
          '>free piling mat example</a> or <a href="' +
            trial +
            '/demo/">watch the 45-second demo</a>. You can also <a href="' +
            trial +
            '/piling-mat-checklist.pdf">download a blank brief checklist</a>.</p>'
        );
      }
    }
    s = s
      .replaceAll(
        "Free preliminary calculator · £299.99 reviewed design pack",
        "Free example and enquiry · £300.00 reviewed design pack"
      )
      .replaceAll(
        "Free preliminary calculator; design pack issued after engineering review",
        "Free trial and enquiry. David Miller checks the pack before issue."
      )
      .replaceAll(
        '£299.99 / design pack</td><td data-label="Next step"><a href="/bre470.html">',
        '£300.00 / design pack</td><td data-label="Next step"><a href="/bre470.html">'
      )
      .replaceAll(
        "The standalone site for the BRE470 Piling Mat Designer, with the same engine as the calculator on this site.",
        "Try a free sample calculation, inspect the A3 drawing and prepare a brief for David Miller."
      )
      .replaceAll(
        "BRE470 Piling Mat Designer: preliminary working platform calculations based on BR 470. A design pack is issued only after engineering review.",
        "Try a free piling mat example with reference to BR 470 (BRE 2004). David Miller must check the project before issue."
      )
      .replaceAll(
        'href="/bre470.html">Calculate & submit ↗',
        'href="/bre470.html">Try free example'
      )
      .replace(
        /<p>A free preliminary working platform \/ piling mat calculator based on BR 470,[^<]*<\/p>/g,
        "<p>Try a free example with reference to BR 470 (BRE 2004). David Miller must check the project before issuing a £300.00 pack with calculations, drawings, RAMS and an ITP.</p>"
      )
      .replaceAll(">bre470pilingmatdesign.com<", ">Piling mat designer<")
      .replaceAll(">www.bre470pilingmatdesign.com<", ">Piling mat designer<")
      .replaceAll(
        "BRE470 bre470pilingmatdesign.com standalone",
        "BRE470 standalone"
      )
      .replace(
        /https?:\/\/(?:www\.)?bre470pilingmatdesign\.com\/?(?=[?#"'<> ])/gi,
        trial + "/"
      );
    if (pages.includes(file) && s.includes("299.99"))
      throw Error("Check remaining prices in " + file + " before proceeding.");
  }
  if (purchase && s.includes(purchase))
    throw Error(
      "The old payment target remains in " +
        file +
        ". Review this file manually."
    );
  if (s !== original) changes.push([file, s]);
}
if (!changes.some(([name]) => name === "bre470.html"))
  throw Error("Expected an updated calculator page.");
await mkdir(out, { recursive: false });
for (const [name, s] of changes) {
  const dest = join(out, name);
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, s, { flag: "wx" });
  console.log("Preview replacement: " + name);
}
console.log(
  "Review changed files in a full staging copy. Never publish this partial folder as a complete website."
);
