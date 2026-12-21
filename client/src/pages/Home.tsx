import { Link } from "wouter";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { QUOTE_URL } from "@/components/SiteFrame";
import {
  GROUND_NOTICE,
  REVIEW_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
} from "@shared/review";
import "./home.css";

export default function Home() {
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
            <p>
              Calculate a preliminary thickness with reference to BR 470 (BRE
              2004). Use the calculator free, then submit for engineering review
              for £299.99.
            </p>
            <div className="home-actions">
              <Link href="/calculator" className="tw-button tw-button-bright">
                Start free calculation <ArrowRight size={20} aria-hidden />
              </Link>
              <Link href="/status" className="hero-status">
                Check review status <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="tw-wrap home-band">
        <p className="tw-eyebrow">How it works</p>
        <h2>From site data to review</h2>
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
              View the preliminary thickness, cross-section, plan and
              calculation steps, or see why the case needs specialist help.
            </p>
          </li>
          <li>
            <span>03</span>
            <h3>Request a review</h3>
            <p>{REVIEW_NOTICE}</p>
          </li>
        </ol>
      </section>
      <section className="home-summary">
        <div className="tw-wrap">
          <div>
            <h2>The engineer-reviewed pack</h2>
            <p>
              The issued pack includes drawings, calculations, a risk assessment
              and a check certificate with a named reviewer, date and revision.
            </p>
          </div>
          <div>
            <p>
              {GROUND_NOTICE} {PROCEDURE_NOTICE} {PLATFORM_NOTICE}
            </p>
            <a className="home-contact" href={QUOTE_URL}>
              Need it designed for you? Get a quote{" "}
              <ArrowUpRight size={18} aria-hidden />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
