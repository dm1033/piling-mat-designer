import { Link } from "wouter";
import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import PackPreview from "@/components/PackPreview";
import { trpc } from "@/lib/trpc";
import {
  CONSULTANCY,
  FAQ,
  PRICE,
  QUOTE_URL,
  TRUSTPILOT_URL,
  VALUE,
} from "@shared/service";
import {
  GROUND_NOTICE,
  REVIEW_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
} from "@shared/review";
import "./home.css";

export default function Home() {
  const product = trpc.design.product.useQuery();
  const checkoutOpen = product.isSuccess && product.data.available;
  return (
    <>
      <section className="home-intro">
        <img
          className="home-image"
          src="/brand/working-platform.webp"
          srcSet="/brand/working-platform-640.webp 640w, /brand/working-platform-900.webp 900w, /brand/working-platform.webp 1664w"
          sizes="(max-width: 760px) 100vw, 75vw"
          fetchPriority="high"
          width={1664}
          height={936}
          alt="Tracked piling rig on a granular working platform at dusk"
        />
        <div className="tw-wrap home-hero">
          <div className="home-copy">
            <p className="tw-eyebrow">
              BRE470 <span aria-hidden>/</span> Working platforms
            </p>
            <h1>Piling mat designer</h1>
            <p>{VALUE}</p>
            <div className="home-actions">
              <Link href="/calculator" className="tw-button tw-button-bright">
                Start free calculation <ArrowRight size={20} aria-hidden />
              </Link>
              <a href="#pack" className="hero-status">
                Preview the pack <ArrowRight size={17} aria-hidden />
              </a>
            </div>
          </div>
        </div>
      </section>
      <section className="tw-wrap home-band" aria-labelledby="process">
        <p className="tw-eyebrow">How it works</p>
        <h2 id="process">From site data to review</h2>
        <ol className="home-flow">
          <li>
            <span>01</span>
            <h3>Enter your inputs</h3>
            <p>
              Use the ground investigation, specified fill and supplier loading
              sheet. The rig catalogue provides geometry only.
            </p>
          </li>
          <li>
            <span>02</span>
            <h3>Inspect the calculation</h3>
            <p>
              View the preliminary thickness with reference to BR 470 (BRE
              2004), both load cases and every calculation step. See why a case
              falls outside scope.
            </p>
          </li>
          <li>
            <span>03</span>
            <h3>Request a review</h3>
            <p>{REVIEW_NOTICE}</p>
            <Link href="/status" className="home-contact">
              Check review status <ArrowRight size={16} aria-hidden />
            </Link>
          </li>
        </ol>
      </section>
      <section id="pack" className="home-pack" aria-labelledby="pack-title">
        <div className="tw-wrap home-band pack-grid">
          <div className="pack-info">
            <p className="tw-eyebrow">Engineering review / {PRICE}</p>
            <h2 id="pack-title">What’s in the pack?</h2>
            <p>
              Once the review is complete and the engineer authorises issue, we
              email an A4 PDF for the submitted site and plant configuration.
            </p>
            <ul>
              <li>
                <b>Design record and check certificate</b>
                <p>Reference, named reviewer, date and revision.</p>
              </li>
              <li>
                <b>Calculations and drawings</b>
                <p>
                  Inputs, substituted equations, load cases, cross-section and
                  plan.
                </p>
              </li>
              <li>
                <b>RAMS and inspection &amp; test plan</b>
                <p>
                  Risk assessment, method statement, inspection stages, test criteria and handover records.
                </p>
              </li>
            </ul>
            <p className="pack-note">
              {checkoutOpen
                ? "Complete the free calculation before submitting."
                : "Online checkout is currently unavailable."}{" "}
              <Link href="/terms">Read the paid pack terms</Link>.
            </p>
            <Link className="tw-button" href="/calculator">
              {checkoutOpen
                ? `Submit for engineering review — ${PRICE}`
                : "Start free calculation"}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <PackPreview />
        </div>
      </section>
      <section
        className="tw-wrap home-band home-author"
        aria-labelledby="author"
      >
        <img
          width="680"
          height="680"
          loading="lazy"
          src="/brand/david-miller.webp"
          alt="David Miller"
        />
        <div>
          <p className="tw-eyebrow">Calculator author</p>
          <h2 id="author">David Miller CEng MSc</h2>
          <p>
            Chartered civil engineer and director of Temporary Works Consulting
            &amp; Design Ltd. David leads the engineering review of paid piling
            mat submissions.
          </p>
          <a className="home-contact" href={CONSULTANCY + "/about.html"}>
            Meet David <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
        <div className="home-reviews">
          <h3>Trustpilot reviews</h3>
          <p>
            Visit the consultancy’s public profile to check the latest feedback
            or share your experience.
          </p>
          <a className="home-contact" href={TRUSTPILOT_URL}>
            View on Trustpilot <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
      </section>
      <section className="tw-wrap home-band home-faq" aria-labelledby="faq">
        <div>
          <p className="tw-eyebrow">FAQs</p>
          <h2 id="faq">Before you submit</h2>
          <Link className="home-contact" href="/reference">
            Method and scope <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={22} aria-hidden />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="home-summary">
        <div className="tw-wrap">
          <div>
            <h2>Planning a working platform?</h2>
            <Link href="/calculator" className="tw-button">
              Start free calculation <ArrowRight size={18} aria-hidden />
            </Link>
            <a className="home-contact" href={QUOTE_URL}>
              Need it designed for you? Get a quote{" "}
              <ArrowUpRight size={18} aria-hidden />
            </a>
          </div>
          <div>
            <p>
              {GROUND_NOTICE} {PROCEDURE_NOTICE}
            </p>
            <p>{PLATFORM_NOTICE}</p>
          </div>
        </div>
      </section>
    </>
  );
}
