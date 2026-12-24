import { CONTACT, QUOTE_URL } from "@shared/service";
import { Link } from "wouter";
import {
  GROUND_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
  REVIEW_NOTICE,
} from "@shared/review";

export default function ForContractors({
  partner = false,
}: {
  partner?: boolean;
}) {
  return (
    <div className="min-h-[55vh] bg-slate-100 text-[#0B192C]">
      <div className="bg-[#0B192C] text-white">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-7">
          <p className="tw-eyebrow tw-eyebrow-dark">
            BRE470 / {partner ? "Teams" : "Contractors"}
          </p>
          <h1 className="text-4xl sm:text-5xl max-w-3xl font-bold">
            {partner
              ? "Plan a working platform calculation with your team"
              : "Piling mat calculations for contractors"}
          </h1>
          <p className="text-lg max-w-2xl">
            {partner
              ? "Arrange a demonstration with David Miller CEng MSc. Bring a rig loading sheet and ground investigation to discuss how your team records design inputs and handles questions."
              : "Check a preliminary thickness with reference to BR 470 (BRE 2004). Bring the supplier’s loading sheet for the actual rig configuration, the project ground investigation and the specified platform material properties."}
          </p>
          <div className="flex gap-5 flex-wrap items-center">
            <Link
              href="/calculator"
              className="bg-white rounded text-[#0B192C] font-bold px-5 py-4"
            >
              Start free calculation
            </Link>
            <a
              className="underline py-3"
              href={
                partner
                  ? "mailto:" + CONTACT + "?subject=BRE470%20Demo%20Request"
                  : QUOTE_URL
              }
            >
              {partner
                ? "Arrange a demonstration"
                : "Need it designed for you? Get a quote"}
            </a>
          </div>
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-6 py-12 space-y-8">
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Engineering review for £300.00</h2>
          <p>{REVIEW_NOTICE}</p>
          <p>
            Use the{" "}
            <Link className="underline" href="/status">
              status page
            </Link>{" "}
            to answer questions with your reference and checkout email. If the
            reviewer rejects your submission, we refund the amount paid.
          </p>
          <p>
            David Miller checks each new pack before issue. It includes the
            calculations, drawings, risk assessment and method statement (RAMS),
            inspection and test plan (ITP) and a check certificate identifying
            the reviewer and revision.
          </p>
        </section>
        <aside className="border-l-4 border-amber-600 px-5 py-2 space-y-2">
          <p>
            {GROUND_NOTICE} {PROCEDURE_NOTICE}
          </p>
          <p>{PLATFORM_NOTICE}</p>
        </aside>
        <nav
          aria-label="Contractor resources"
          className="flex flex-wrap items-center gap-5 underline font-semibold"
        >
          <Link className="py-3" href="/cpd">
            Book a training session
          </Link>
          <Link className="py-3" href="/blog">
            Read the guidance
          </Link>
          <a className="py-3" href="tel:+447900984900">
            Call 07900 984900
          </a>
        </nav>
      </div>
    </div>
  );
}
