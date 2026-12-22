import { Link, useLocation } from "wouter";
import { COMPANY, CONTACT, REGISTERED_OFFICE } from "@shared/service";
import { termsSections, TERMS_VERSION } from "@shared/terms";

const privacy = [
  [
    "Who looks after your information",
    `${COMPANY}, company number 17198188, is the UK data controller for this service. Write to ${REGISTERED_OFFICE} or email ${CONTACT}. This notice covers the BRE470 calculator, orders, status service and CPD requests.`,
  ],
  [
    "Information we receive",
    "Free calculations run in your browser. The free calculator does not send project inputs to our server when you type. If you start paid checkout, we record your account identifier, project details, plant and ground data, supplier references, calculation record, terms choice and a payment reference, even if you leave checkout before paying.",
    "Our sign-in provider supplies an account identifier and may provide a name and email. Stripe supplies payment and refund references, payment status, amount and checkout email. We do not receive your full card number. We store review questions, replies, decisions and delivery records, including the final PDF when issued. Your employer or project team may give us your business contact details.",
    "For training requests we collect the contact, organisation and session details you supply. Servers also receive technical information such as IP addresses, browser headers and request times to operate and protect the service. Avoid unnecessary personal or sensitive information in project fields and replies.",
  ],
  [
    "Purposes and UK GDPR lawful bases",
    "We use account, project and payment information to take requested steps before a contract and to provide the contract, including review, delivery, support and refunds. Required details are necessary to process your order or identify a submission. We cannot complete those steps without them.",
    "Where you represent an organisation, our legitimate interests include providing the service to that organisation, communicating with its representatives and maintaining engineering records. We also have legitimate interests in security, preventing misuse and handling legal claims. We use transaction records to meet legal obligations including accounting and tax duties.",
    "The preliminary calculation is automated. A named engineer decides whether to issue a design pack. We do not make solely automated decisions with legal or similarly significant effects. We do not sell your information or add buyers to a marketing list.",
  ],
  [
    "Who receives it and international transfers",
    "Authorised personnel and our hosting, database, private storage, authentication and mail providers handle information as needed. Stripe handles payments and fraud prevention under its own privacy notice. Where required, information may go to advisers, insurers, authorities or the courts.",
    "Suppliers may process data outside the UK. Where a restricted transfer is necessary, we use a UK adequacy regulation or appropriate safeguards such as the UK International Data Transfer Agreement or UK Addendum. Contact us for details of recipients or a copy of the relevant safeguards.",
  ],
  [
    "Retention and security",
    "We keep active account information while needed for access. We review abandoned orders and correspondence when they are no longer needed for support or disputes. We retain payment records for applicable tax and accounting periods. We retain engineering records, including immutable issued revisions, for as long as project obligations, insurance terms and relevant claim periods require. A legal hold can extend these periods. We then delete or anonymise personal information when permitted.",
    "Keep your reference and checkout email private. Together they can be used to read review questions and submit replies. Contact us immediately if you think someone has accessed them without permission.",
  ],
  [
    "Usage counts",
    "We count completed calculator runs and clicks on the quote link without adding an identifier to your device. These requests contain only the event name and omit cookies and the referring page. The counter stores daily totals without IP addresses, email addresses, project values or unique visitor IDs. We count checkout sessions and confirmed payments from order records. See the cookie notice for controls.",
  ],
  [
    "Your rights and complaints",
    `Email ${CONTACT} to request access, correction, deletion, restriction or portability where applicable, or to object to processing based on legitimate interests. Where consent applies, you may withdraw it without affecting earlier lawful processing. We may need to verify your identity. Some rights are limited by legal or record-keeping duties. You can complain to us and to the Information Commissioner’s Office (ICO).`,
  ],
] as const;

const cookies = [
  [
    "Necessary sign-in cookies",
    "bre470_login lasts up to 10 minutes. It ties your sign-in attempt to the returning authentication response and is cleared on return.",
    "app_session_id lasts up to eight hours. It keeps you signed in to your account or the owner queue and is cleared when you sign out. These first-party cookies are HTTP-only. The free calculator and guest status lookup do not require sign-in.",
  ],
  [
    "Temporary calculator entries",
    "If you start sign-in or checkout from the calculator, bre470-inputs-v1 in this tab’s session storage lets you restore your calculator entries. It does not contain account, email or project names. The app stops accepting the copy after 30 minutes and removes it on the next check, on discard or reset, or on confirmed payment. Closing the tab normally clears it. Use Discard or clear site data on shared devices.",
  ],
  [
    "Measurement and your choices",
    "We set no advertising or analytics cookies. A calculation run and a quote click can increment daily counters. We skip those browser events if your browser sends Do Not Track or Global Privacy Control. We still maintain order and payment records to provide the service.",
    "Use your browser’s site settings to block or remove storage. If storage is blocked, sign-in or restoration of entries may be unavailable. You can still use the free calculator.",
  ],
  [
    "Other websites",
    "Our sign-in provider and Stripe may use their own cookies on their pages. External links, including the consultancy website and Trustpilot, have their own privacy and cookie policies. No review widget, advertising pixel or third-party analytics library is loaded here.",
  ],
] as const;

const pages = {
  "/terms": { label: "Paid design pack terms", sections: termsSections },
  "/privacy": { label: "Privacy policy", sections: privacy },
  "/cookies": { label: "Cookie notice", sections: cookies },
};
export default function Legal() {
  const [route] = useLocation();
  const key = route.toLowerCase().replace(/\/$/, "") as keyof typeof pages;
  const { label, sections } = pages[key];
  return (
    <div className="tw-wrap legal-page">
      <div className="legal-heading">
        <p className="tw-eyebrow">BRE470 / Information</p>
        <h1>{label}</h1>
        <p>
          Version <time dateTime={TERMS_VERSION}>21 December 2026</time>
        </p>
      </div>
      <div className="legal-layout">
        <nav aria-label="Service policies">
          {Object.entries(pages).map(([href, page]) => (
            <Link
              key={href}
              href={href}
              aria-current={key === href ? "page" : undefined}
            >
              {page.label}
            </Link>
          ))}
          <a href={"mailto:" + CONTACT}>Contact us</a>
        </nav>
        <article>
          {sections.map(([title, ...paragraphs]) => (
            <section key={title}>
              <h2>{title}</h2>
              {paragraphs.map(text => (
                <p key={text}>{text}</p>
              ))}
            </section>
          ))}
          <div className="legal-links">
            {key === "/privacy" && (
              <>
                <a href="https://ico.org.uk/make-a-complaint/">
                  Complain to the ICO
                </a>
                <a href="https://stripe.com/gb/privacy">
                  Stripe privacy notice
                </a>
              </>
            )}
            {key === "/cookies" && (
              <a href="https://stripe.com/gb/cookie-settings">
                Stripe cookie settings
              </a>
            )}
            <a href={"mailto:" + CONTACT}>{CONTACT}</a>
            <Link href="/calculator">Return to calculator</Link>
          </div>
        </article>
      </div>
    </div>
  );
}
