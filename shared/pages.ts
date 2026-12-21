import { BLOG_ARTICLES, getArticleBySlug } from "./blog-articles";
import {
  COMPANY,
  CONSULTANCY,
  FAQ,
  PRICE,
  PRICE_PENCE,
  SITE,
  VALUE,
} from "./service";

type PageInfo = {
  path: string;
  title: string;
  description: string;
  label: string;
  privatePage?: boolean;
};
function page(
  path: string,
  label: string,
  title: string,
  description: string
): PageInfo {
  return { path, label, title, description };
}
function privatePage(
  path: string,
  label: string,
  description: string
): PageInfo {
  return {
    ...page(path, label, label + " | BRE470", description),
    privatePage: true,
  };
}
export const publicPages = [
  page(
    "/",
    "Home",
    "BRE470 Piling Mat Designer | Free calculation & design review",
    VALUE
  ),
  page(
    "/calculator",
    "Calculator",
    "Free piling mat thickness calculator | BR 470 (BRE 2004)",
    "Enter plant loads and ground properties for a preliminary thickness with reference to BR 470 (BRE 2004). Inspect both load cases, drawings and calculation steps."
  ),
  page(
    "/reference",
    "Method and scope",
    "BR 470 (BRE 2004) Appendix A | Calculator scope and inputs",
    "Check the supported loading, slope, subgrade and platform ranges, see which supplier records are needed and learn when a bespoke assessment is required."
  ),
  page(
    "/for-contractors",
    "Contractors",
    "Working platform review for piling contractors | BRE470",
    "Prepare a piling mat submission for engineering review. Check the project information, verified plant loads and ground records needed for a working platform."
  ),
  page(
    "/partner",
    "Teams",
    "Piling mat calculator demonstrations for project teams | BRE470",
    "Arrange a demonstration with David Miller CEng MSc. Bring a plant loading sheet and site information to explore preliminary working platform calculations."
  ),
  page(
    "/blog",
    "Guidance",
    "Piling mat guidance for temporary works teams | BRE470",
    "Read David Miller’s guides to piling mat inputs, plant data, temporary works responsibilities, review records and the limits of preliminary calculations."
  ),
  ...BLOG_ARTICLES.map(a =>
    page("/blog/" + a.slug, a.title, a.metaTitle, a.metaDescription)
  ),
  page(
    "/cpd",
    "CPD",
    "Working platform CPD with David Miller | BR 470 (BRE 2004)",
    "Explore a one-hour training session on working platforms and preliminary piling mat calculations for contractors, coordinators and site engineers."
  ),
  page(
    "/terms",
    "Paid pack terms",
    "Paid design pack terms, timing and refunds | BRE470",
    `Read the scope, review timing, cancellation rights, refund terms and liability provisions for the ${PRICE} engineering review and design pack.`
  ),
  page(
    "/privacy",
    "Privacy policy",
    "Privacy policy and UK GDPR rights | BRE470",
    "How Temporary Works Consulting & Design Ltd uses account, project and payment details for engineering review, support and refunds, and how to exercise your rights."
  ),
  page(
    "/cookies",
    "Cookie notice",
    "Cookies and calculator storage | BRE470",
    "What the sign-in cookies and temporary calculator draft do, when they expire, how usage totals are counted and how to manage browser storage."
  ),
];
const pages = new Map(
  [
    ...publicPages,
    privatePage(
      "/status",
      "Check review status",
      "Use a design reference and checkout email to follow a private submission and reply to an engineering review question."
    ),
    privatePage(
      "/payment-success",
      "Payment confirmation",
      "Check whether Stripe has confirmed payment for your engineering review."
    ),
    privatePage(
      "/cpd-success",
      "CPD booking status",
      "Review the status of a CPD booking and its payment."
    ),
    privatePage(
      "/my-designs",
      "My designs",
      "View your design submissions and download issued revisions."
    ),
    privatePage(
      "/account",
      "Account",
      "Manage your account and view your piling mat submissions."
    ),
    privatePage(
      "/redeem",
      "Calculator access",
      "Continue to the free calculator."
    ),
    privatePage(
      "/admin",
      "Owner dashboard",
      "Private activity and submission summary for the designated owner."
    ),
    privatePage(
      "/admin/users",
      "Accounts",
      "Private user administration for the designated owner."
    ),
    privatePage(
      "/admin/designs",
      "Review queue",
      "Private engineering review list for the designated owner."
    ),
    privatePage(
      "/admin/cpd-requests",
      "CPD requests",
      "Private CPD administration for the designated owner."
    ),
  ].map(info => [info.path, info])
);
const detail = privatePage(
  "/admin/designs",
  "Submission details",
  "Private review and issue record for an individual submission."
);
const missing = privatePage(
  "/404",
  "Page not found",
  "Return to the free piling mat calculator or visit Temporary Works Consulting & Design Ltd."
);
export function pageFor(pathname: string) {
  const path = pathname.replace(/\/$/, "") || "/";
  return (
    pages.get(path) ?? (/^\/admin\/designs\/\d+$/.test(path) ? detail : missing)
  );
}

const organisation = CONSULTANCY + "/#organisation";
export function socialImage(path: string) {
  return (
    SITE +
    "/brand/" +
    (path === "/calculator" || path === "/reference"
      ? "share-calculator.png"
      : "share-home.png")
  );
}
export function structuredData(info: PageInfo) {
  if (info.privatePage) return null;
  const url = SITE + info.path;
  const article = info.path.startsWith("/blog/")
    ? getArticleBySlug(info.path.slice(6))
    : null;
  const chain = [["Home", SITE + "/"]];
  if (article) chain.push(["Guidance", SITE + "/blog"]);
  if (info.path !== "/") chain.push([info.label, url]);
  const graph: object[] = [
    {
      "@type": "Organization",
      "@id": organisation,
      name: COMPANY,
      url: CONSULTANCY + "/",
      logo: SITE + "/brand/logo-512.webp",
    },
    {
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumbs",
      itemListElement: chain.map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item,
      })),
    },
  ];
  if (info.path === "/") {
    graph.push(
      {
        "@type": "Product",
        "@id": SITE + "/#pack",
        name: "BRE470 engineering review and design pack",
        description:
          "One site-specific review. An issued PDF contains the calculations, drawings, risk assessment and named review record. Payment submits the inputs for engineering review.",
        brand: { "@id": organisation },
        image: [socialImage(info.path)],
        url: SITE + "/#pack",
        offers: {
          "@type": "Offer",
          url: SITE + "/#pack",
          priceCurrency: "GBP",
          price: (PRICE_PENCE / 100).toFixed(2),
          seller: { "@id": organisation },
        },
      },
      {
        "@type": "FAQPage",
        "@id": SITE + "/#faq",
        mainEntity: FAQ.map(([name, text]) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text },
        })),
      }
    );
  }
  if (article)
    graph.push({
      "@type": "Article",
      "@id": url + "#article",
      headline: article.title,
      description: article.metaDescription,
      url,
      author: {
        "@type": "Person",
        name: article.author,
        url: CONSULTANCY + "/about.html",
      },
      publisher: { "@id": organisation },
      datePublished: article.date,
      image: SITE + article.heroImage,
    });
  return { "@context": "https://schema.org", "@graph": graph };
}

export type HeadEntry = {
  tag: "meta" | "title" | "link" | "script";
  attrs?: Record<string, string>;
  text?: string;
};

// Server entry and in-app navigation share the same, allow-listed values.
// URL queries, arbitrary path segments and private references never enter tags.
export function pageHead(pathname: string): HeadEntry[] {
  const info = pageFor(pathname);
  const entries: HeadEntry[] = [
    { tag: "title", text: info.title },
    { tag: "meta", attrs: { name: "description", content: info.description } },
    {
      tag: "meta",
      attrs: {
        name: "robots",
        content: info.privatePage ? "noindex, nofollow" : "index, follow",
      },
    },
  ];
  if (info.privatePage) return entries;
  const url = SITE + info.path;
  const image = socialImage(info.path);
  const og: Record<string, string> = {
    type: info.path.startsWith("/blog/") ? "article" : "website",
    url,
    title: info.title,
    description: info.description,
    image,
    "image:type": "image/png",
    "image:width": "1200",
    "image:height": "630",
    "image:alt": image.endsWith("calculator.png")
      ? "BRE470 calculator and working platform cross-section"
      : "BRE470 Piling Mat Designer by Temporary Works Consulting & Design Ltd",
    site_name: "BRE470 Piling Mat Designer",
    locale: "en_GB",
  };
  entries.push({ tag: "link", attrs: { rel: "canonical", href: url } });
  for (const [property, content] of Object.entries(og))
    entries.push({
      tag: "meta",
      attrs: { property: "og:" + property, content },
    });
  for (const [name, content] of Object.entries({
    card: "summary_large_image",
    title: info.title,
    description: info.description,
    image,
    "image:alt": og["image:alt"],
  }))
    entries.push({ tag: "meta", attrs: { name: "twitter:" + name, content } });
  entries.push({
    tag: "script",
    attrs: { type: "application/ld+json" },
    text: JSON.stringify(structuredData(info)).replace(/</g, "\\u003c"),
  });
  return entries;
}

export function sitemap() {
  const urls = publicPages.map(
    info => `  <url><loc>${SITE}${info.path}</loc></url>`
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}
