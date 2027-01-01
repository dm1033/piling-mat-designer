import { useState } from "react";
import { ExternalLink, Copy, Download } from "lucide-react";
import { COMPANY, PRICE, REGISTERED_OFFICE, CONTACT } from "@shared/service";
import { downloadText } from "../trial/Project";

export const publicUrl =
  "https://bre470-piling-mat-designer.dmtecs.chatgpt.site";
type Route = {
  n: number;
  group: string;
  company: string;
  route: string;
  angle: string;
  url: string;
};
// Optional private data is supplied only to this build. Never publish it with the trial.
declare const __CONTACTS__: Route[];
declare const __HAS_TRACKER__: boolean;
declare const __HAS_HANDOVER__: boolean;
declare const __HAS_SALES__: boolean;

const intro: Record<number, string> = {
  1: "When you scope a piling tender, would seeing both effective track footprints side by side help you spot missing supplier data?",
  8: "Could your project engineers try turning the rig loading sheet from a completed job into a short piling mat brief?",
  9: "Would your piling team find it useful to compare two effective load cases and see where the site plan is still needed?",
  12: "What would your Temporary Works Coordinator want to see in a small piling job’s inspection plan?",
  13: "Would your estimating team try a free worked example and tell me how its inputs compare with your usual rig loading sheets?",
};
const sign = [
  "David Miller CEng MSc",
  COMPANY,
  REGISTERED_OFFICE,
  CONTACT,
  "",
  "If you’d prefer no further emails, reply “no thanks” and I’ll update my list.",
].join("\n");
const demoLinks =
  "Try the free calculator\n" +
  publicUrl +
  "/calculator/\n\nWatch the 45-second demo\n" +
  publicUrl +
  "/demo/";
function letter(company: Route | undefined, kind: string) {
  const hello = "Hello " + (company ? company.company + " " : "") + "team,";
  let body: string[];
  if (kind === "follow")
    body = [
      "Subject — Feedback on the piling mat example",
      hello,
      "I’m following up once about the free piling mat example. Did the load plans and sample inspection sheet cover the information you normally need for a tender?",
      "Here’s the five-page sample if that’s easier to circulate internally.\n" +
        publicUrl +
        "/piling-mat-sample.pdf",
      demoLinks,
      "The sample is preliminary and cannot be used for construction.",
      "I’d welcome one improvement you would make. I’ll leave it there unless you’d like a walkthrough.",
    ];
  else if (kind === "post")
    return [
      "Who checks the details behind a piling mat calculation?",
      "I’ve put a free example online for piling engineers and Temporary Works Coordinators. Switch between ground types, compare two load cases and look at the dimensioned section. One example shows why the calculator sometimes needs to stop and refer a job for a bespoke assessment.",
      "Try it without signing up and tell me what’s missing from the five-page preview.",
      demoLinks,
      "The demo is preliminary and cannot be used for construction. A first project enquiry is free. The standard " +
        PRICE +
        " project pack includes my engineering check, drawings, RAMS and an inspection and test plan, subject to agreed scope and a satisfactory review.",
      "David Miller CEng MSc · " + COMPANY + "\n\n#Piling #TemporaryWorks",
    ].join("\n\n");
  else
    body = [
      "Subject — Free piling mat example for your estimating team",
      hello,
      (company && intro[company.n]) ||
        "Could your piling or temporary works team spare a few minutes to try a free working platform example?",
      "I’ve built a free demonstration with reference to BR 470 (BRE 2004). Compare two load cases and see the section, plans and sample inspection records. No account or card is needed.",
      demoLinks,
      "The demo is preliminary and cannot be used for construction. A first project enquiry is free. For an agreed standard project, the " +
        PRICE +
        " pack covers my engineering check, drawings, RAMS and an inspection and test plan. I only issue a pack after a satisfactory review.",
      "Would a 15-minute walkthrough be useful, or is there one change you’d suggest?",
    ];
  return [...body, sign].join("\n\n");
}
function TextActions({ text, name }: { text: string; name: string }) {
  const [copied, set] = useState("");
  return (
    <>
      <pre tabIndex={0}>{text}</pre>
      <div className="actions">
        <button
          className="btn dark"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              set("Copied.");
            } catch {
              set("Select and copy the text above.");
            }
          }}
        >
          <Copy />
          Copy text
        </button>
        <button
          className="btn secondary"
          onClick={() => downloadText(name + ".txt", text)}
        >
          <Download /> Save text
        </button>
        <small role="status">{copied}</small>
      </div>
    </>
  );
}
export function Invitations() {
  const first = __CONTACTS__.filter(v => v.group === "First five");
  const [selected, select] = useState(first[0]?.n || 0),
    [kind, choose] = useState("intro");
  const recipient = first.find(v => v.n === selected);
  return (
    <div className="resources">
      <div className="row">
        <h2>Invite a small pilot group</h2>
        {__HAS_TRACKER__ && (
          <a className="btn primary" download href="/contractor-tracker.xlsx">
            <Download /> Contractor tracker
          </a>
        )}
      </div>
      {__HAS_SALES__ && (
        <section
          className="sales-links"
          aria-label="Private marketing and sales"
        >
          <div>
            <h3>Marketing and sales</h3>
            <p>
              Check existing drafts and responses before inviting a firm. Keep
              this desk and its downloads private.
            </p>
          </div>
          <div className="actions">
            <a
              href="/sales/"
              className="btn dark"
              target="_blank"
              rel="noreferrer"
            >
              Open sales kit <ExternalLink />
            </a>
            <a href="/sales-kit.zip" className="btn secondary" download>
              <Download /> Private ZIP
            </a>
          </div>
        </section>
      )}
      <div className="reader">
        <aside className="instructions">
          <h3>Start with five contractors</h3>
          <p>
            <a href={publicUrl + "/demo/"} target="_blank" rel="noreferrer">
              45-second demo <ExternalLink />
            </a>
          </p>
          <a
            href={publicUrl + "/piling-mat-invitation.pdf"}
            target="_blank"
            rel="noreferrer"
          >
            One-page invitation with QR code (PDF) <ExternalLink />
          </a>
          <p>
            Invite companies to try the example free. The first enquiry is free.
            Confirm the {PRICE} project scope before undertaking a review. Ask
            what they would need to include the pack in a tender.
          </p>
          {first.length > 0 && (
            <label>
              Suggested first group
              <select
                value={selected}
                onChange={e => select(Number(e.target.value))}
              >
                {first.map(r => (
                  <option key={r.n} value={r.n}>
                    {r.company}
                  </option>
                ))}
              </select>
            </label>
          )}
          {recipient && (
            <div className="address">
              <b>{recipient.route}</b>
              <p>{recipient.angle}</p>
              <a href={recipient.url} rel="noreferrer" target="_blank">
                Company contact page <ExternalLink />
              </a>
            </div>
          )}
          <p>
            Check the organisation, corporate recipient and route before
            writing. Respect each channel’s stated purpose. Suppress previous
            opt-outs and use a suitable legal basis for personal data. A public
            address alone does not establish consent.
          </p>
          <a
            href="https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/"
            rel="noreferrer"
            target="_blank"
          >
            ICO guidance on business marketing
          </a>
          <p>
            Send only after a final review. Record the first contact and any
            response. Stop on objection. Measure how many companies try the
            example, request a walkthrough or submit a usable brief.
          </p>
          {__HAS_TRACKER__ && (
            <p className="hint">
              The tracker covers all 40 specialist contractors in section 3.2 of
              the June report. 34 have published routes and six are on hold.
              Check for group companies before writing. Check the date against
              the source in the workbook and confirm each route before use.
            </p>
          )}
        </aside>
        <div className="controls">
          <label>
            Message
            <select value={kind} onChange={e => choose(e.target.value)}>
              <option value="intro">First invitation</option>
              <option value="follow">Single follow-up</option>
              <option value="post">LinkedIn post</option>
            </select>
          </label>
          <TextActions
            text={letter(recipient, kind)}
            key={kind + selected}
            name={
              "piling-mat-" + kind + (kind === "post" ? "" : "-" + selected)
            }
          />
          <p className="hint">
            Drafts only. Nothing is sent or published by this page.
          </p>
        </div>
      </div>
    </div>
  );
}
const prompt = [
  "Open my existing Manus Website Builder project for dm1033/piling-mat-designer. PREVIEW ONLY. Do not publish, change the domain, use production data, send email, set up payments or run migrations.",
  "Save the current checkpoint. Fetch origin and read the latest main commit. Check for ops/build-trial.mjs and client/src/trial/Trial.tsx. If either is absent, report the SHA and preview the codex/piling-platform-trial-and-review branch in a separate checkout if available. Do not overwrite unpublished edits, merge or push.",
  "Use the repository’s locked pnpm version and install with the frozen lockfile. Build the public static trial only with pnpm build:trial. Use an installed Chromium binary via CHROMIUM_PATH or Playwright’s local Chromium. Set TRIAL_ORIGIN=https://www.bre470pilingmatdesign.com for canonical URLs. Run pnpm check, pnpm test and pnpm test:trial. Report failures and skipped engineering examples explicitly.",
  "Serve dist/trial with directory index routing for /calculator/, /demo/ and /project/, preserving query strings. Allow /healthz, /piling-mat-sample.pdf, /piling-mat-drawing-a3.pdf, /piling-mat-invitation.pdf, /piling-mat-guide.pdf, /piling-mat-checklist.pdf and the custom 404. Never serve dist/desk, sales files, customer documents, Git files, working files, the Node admin app or Stripe endpoints. Keep STRIPE_MODE=disabled and LIVE_CHECKOUT_ENABLED=0. No live keys.",
  "Test 45-second video playback on narrow and wide screens. Jump to 32 seconds and back to 4, check the transcript, then verify that both shared links work. Inspect all PDF links and QR codes, including the blank checklist. The supplied static guide and checklist point at the public trial. Flag any changes needed before a domain cutover.",
  "Test desktop and mobile, both effective load cases, a refusal, reset and changing rigs. Use synthetic inputs through the email draft and saved text. Do not actually send it. Check all pages of the sample carry SAMPLE and PRELIMINARY — NOT FOR CONSTRUCTION. Verify the standard pack costs £300.00 and requires David Miller’s personal review. No automatic checking, signatures, certificates or construction release.",
  "Return the preview link, exact source SHA, test results, screenshots, existing domain bindings and any proposed DNS changes. Stop and wait for me to publish.",
].join("\n\n");
export function Guide() {
  return (
    <div className="resources">
      <h2>Before you accept an order</h2>
      <div className="reader">
        <aside className="instructions">
          <h3>Keep the trial separate</h3>
          <p>
            Share only{" "}
            <a href={publicUrl} target="_blank" rel="noreferrer">
              the public trial
            </a>{" "}
            with customers. Email enquiries arrive only when the customer sends
            them. Use the complete text here or request the saved file if an
            email client has reformatted the message.
          </p>
          <p>
            Do not share this private desk or use the sample for site work.
            Confirm receipt of the project evidence, scope, fees and timing
            manually.
          </p>
          <h3>Outstanding checks</h3>
          <ul>
            <li>
              David must confirm the licensed references, operating limits, rig
              sources and independent worked examples for cohesive and granular
              ground with and without reinforcement.
            </li>
            <li>
              Review the design basis, material, site drawing, hazards,
              contractor method and testing arrangements. Record any independent
              check separately. The site requires its own signed Working
              Platform Certificate.
            </li>
            <li>
              Confirm the fee and tax treatment, terms, professional cover,
              privacy arrangements, retention and who may review.
            </li>
            <li>
              Validate owner sign-in, email delivery, private storage and
              recovery. Test real sandbox payment, query, approval, issue,
              download and refund flows. Keep online payment off until
              explicitly released.
            </li>
            <li>
              Check the consultancy’s referral links and any older direct
              payment links separately. Share the working trial address until
              both original domain bindings have been verified.
            </li>
          </ul>
        </aside>
        <div className="controls">
          {__HAS_HANDOVER__ && (
            <>
              <h3>Original site handover</h3>
              <p>
                The ZIP includes a static build for the original address and a
                separate tool for correcting the consultancy site in staging.
                Read README.txt first. Never upload the entire handover.
              </p>
              <a className="btn dark" href="/launch-handover.zip" download>
                <Download /> Download site handover
              </a>
            </>
          )}
          <h3>Optional Manus preview</h3>
          <p>
            Use this in the existing Manus project to test a return to the
            original address. The separate public link works independently.
          </p>
          <TextActions name="manus-preview" text={prompt} />
        </div>
      </div>
    </div>
  );
}
