import { renderToString, renderToStaticMarkup } from "react-dom/server";
import { Trial, faq } from "../client/src/trial/Trial";
import { SampleDocument } from "../client/src/trial/Document";
import { COMPANY, CONTACT, PRICE } from "@shared/service";
import { SamplePlot } from "../client/src/trial/Plot";
import { Invitation } from "../client/src/trial/Invitation";
import { Tour } from "../client/src/trial/Tour";
export const invitation = (origin: string, logo: string, hero: string) =>
  renderToStaticMarkup(<Invitation origin={origin} logo={logo} hero={hero} />);
export const plot = () => renderToStaticMarkup(<SamplePlot />);
export const sample = () => renderToStaticMarkup(<SampleDocument />);
export function tour(origin: string, css: string) {
  const summary =
    "Try the free piling mat example. Watch two load cases, a project enquiry and David Miller’s review process in 45 seconds.";
  const url = origin + "/demo/";
  const title = "Piling Mat Designer | 45-second demo";
  const movie = url + "piling-mat-demo.mp4";
  const image = url + "poster.jpg";
  return (
    "<!doctype html>" +
    renderToStaticMarkup(
      <html lang="en-GB">
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="referrer" content="no-referrer" />
          <meta name="theme-color" content="#0b192c" />
          <meta
            httpEquiv="Content-Security-Policy"
            content="default-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
          />
          <title>{title}</title>
          <meta name="description" content={summary} />
          <link rel="canonical" href={url} />
          <link rel="icon" href="/brand/logo.webp" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={summary} />
          <meta property="og:type" content="video.other" />
          <meta property="og:url" content={url} />
          <meta property="og:image" content={image} />
          <meta
            property="og:image:alt"
            content="Piling mat designer demo with a tracked rig at sunset"
          />
          <meta property="og:video" content={movie} />
          <meta property="og:video:type" content="video/mp4" />
          <meta property="og:video:width" content="1440" />
          <meta property="og:video:height" content="810" />
          <meta name="twitter:card" content="summary_large_image" />
          <link rel="stylesheet" href={"/" + css} />
          <link rel="stylesheet" href="/demo/tour.css" />
          <script defer src="/demo/tour.js" />
        </head>
        <body>
          <Tour origin={origin} />
        </body>
      </html>
    )
  );
}
export function render(
  initial: "home" | "project" | "calculator",
  origin: string,
  script: string,
  css: string
) {
  const title = {
    home: "Piling Mat Designer | Free BR 470 example & £300.00 pack",
    project: "Prepare a Piling Mat Enquiry | David Miller CEng MSc",
    calculator: "Free Piling Mat Calculator | BR 470 example",
  }[initial];
  const path = initial === "home" ? "/" : "/" + initial + "/";
  const url = origin + path;
  const description =
    "Try a free working platform calculation with reference to BR 470 (BRE 2004). Request a " +
    PRICE +
    " pack with David Miller’s check, drawings, RAMS and an ITP.";
  const json = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: COMPANY,
        url: origin,
        email: CONTACT,
        logo: origin + "/brand/logo.webp",
      },
      {
        "@type": "Service",
        name: "Piling mat engineering review",
        description,
        provider: { "@type": "Organization", name: COMPANY },
        areaServed: "United Kingdom",
        url,
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(([name, text]) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text },
        })),
      },
    ],
  };
  return (
    '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    title +
    "</title>" +
    '<meta name="description" content="' +
    description +
    '"><meta name="theme-color" content="#0B192C"><meta name="referrer" content="no-referrer">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; img-src 'self' data:; connect-src " +
    origin +
    "/robots.txt; object-src 'none'; base-uri 'none'; form-action 'none'\">" +
    '<link rel="canonical" href="' +
    url +
    '"><link rel="icon" href="/brand/logo.webp"><meta property="og:type" content="website"><meta property="og:url" content="' +
    url +
    '"><meta property="og:title" content="' +
    title +
    '"><meta property="og:description" content="' +
    description +
    '"><meta property="og:image" content="' +
    origin +
    '/brand/working-platform.webp">' +
    '<link rel="preload" href="/fonts/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>' +
    '<link rel="stylesheet" href="/' +
    css +
    '"><script type="application/ld+json">' +
    JSON.stringify(json).replace(/</g, "\\u003c") +
    "</script></head><body>" +
    "<noscript>Turn on JavaScript to change the example or prepare a brief. You can also email " +
    CONTACT +
    '.</noscript><div id="app" data-page="' +
    initial +
    '">' +
    renderToString(<Trial initial={initial} />) +
    '</div><script defer src="/' +
    script +
    '"></script></body></html>'
  );
}
