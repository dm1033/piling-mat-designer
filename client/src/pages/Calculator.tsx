import { useState } from "react";
import { Link } from "wouter";
import {
  calculateDesign,
  type CalculationOutcome,
  type DesignInputs,
} from "@shared/bre470-calc";
import {
  GROUND_NOTICE,
  PLATFORM_NOTICE,
  PRELIMINARY,
  PROCEDURE_NOTICE,
} from "@shared/review";
import {
  emptyForm,
  forgetInputs,
  readInputs,
  savedInputs,
  type CalculatorForm,
} from "@/lib/calculator-form";
import AuditTrail from "@/components/AuditTrail";
import CalculatorFields from "@/components/CalculatorFields";
import ReviewCheckout from "@/components/ReviewCheckout";
import RiskPreview from "@/components/RiskPreview";
import CrossSection from "@/components/CrossSection";
import PlanView from "@/components/PlanView";
import "./calculator.css";

export default function Calculator() {
  const [form, setForm] = useState<CalculatorForm>(emptyForm);
  const [saved, setSaved] = useState(savedInputs);
  const [checked, setChecked] = useState<CalculationOutcome | null>(null);
  function update(fields: Partial<CalculatorForm>) {
    setForm(current => ({ ...current, ...fields }));
    setChecked(null);
  }
  function reset() {
    setSaved(null);
    forgetInputs();
    setForm(emptyForm);
    setChecked(null);
  }
  const result = checked?.status === "refuse" ? null : checked;
  const inputs = readInputs(form);
  return (
    <main className="min-h-screen text-[#0B192C] bg-slate-100">
      <nav className="bg-[#0B192C] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 py-5 px-6">
          <Link href="/" className="font-bold">
            BRE470 Piling Mat Designer
          </Link>
          <div className="flex gap-4 underline">
            <Link href="/reference">Method and scope</Link>
            <Link href="/status">Review status</Link>
          </div>
        </div>
      </nav>
      <div className="max-w-6xl mx-auto p-5 space-y-6">
        <h1 className="text-3xl font-bold">
          Preliminary piling mat calculation
        </h1>
        <p>With reference to BR 470 (BRE 2004) Appendix A. {GROUND_NOTICE}</p>
        {saved && (
          <div className="bg-white p-5 space-y-3 border rounded">
            <p>
              This tab has entries from your last sign-in or checkout. Confirm
              that the site and supplier sheet still apply.
            </p>
            <div className="flex gap-4 flex-wrap">
              <button
                className="calc-submit"
                onClick={() => {
                  setForm(saved);
                  setSaved(null);
                  forgetInputs();
                  setChecked(calculateDesign(readInputs(saved)));
                }}
              >
                Restore my entries
              </button>
              <button onClick={reset} className="underline">
                Discard
              </button>
            </div>
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <form
            onSubmit={e => {
              e.preventDefault();
              setChecked(calculateDesign(inputs));
              document.getElementById("result")?.focus();
            }}
            className="space-y-4"
          >
            <CalculatorFields form={form} update={update} />
            <button className="calc-submit">
              Calculate preliminary thickness
            </button>
            <button
              type="button"
              className="underline min-h-12"
              onClick={reset}
            >
              Clear all inputs
            </button>
          </form>
          <section
            id="result"
            className="space-y-4 min-w-0 lg:sticky lg:top-5"
            tabIndex={-1}
          >
            <div className="review-mark bg-amber-100 text-amber-950 p-3 font-bold text-center text-sm">
              {PRELIMINARY}
            </div>
            <div
              aria-live="polite"
              className="p-5 bg-white border rounded-lg space-y-2"
            >
              {!checked ? (
                <>
                  <h2 className="font-bold text-xl">
                    Enter the site and plant data
                  </h2>
                  <p>
                    Calculate to see a thickness, the substituted equations or a
                    reason why this case needs help.
                  </p>
                </>
              ) : checked.status === "refuse" ? (
                <>
                  <h2 className="font-bold text-xl text-red-900">
                    {checked.code === "input"
                      ? "Check your inputs"
                      : "Outside scope"}
                  </h2>
                  <p>{checked.reason}</p>
                </>
              ) : (
                <>
                  <h2 className="text-base font-semibold">
                    {checked.status === "warning"
                      ? "Review warnings"
                      : "Scope checks passed"}
                  </h2>
                  <p className="font-bold text-4xl">
                    {checked.designThicknessMm} mm
                  </p>
                  <p>{checked.summary}</p>
                  {checked.warnings.map(w => (
                    <p key={w} className="text-amber-950 text-sm">
                      {w}
                    </p>
                  ))}
                </>
              )}
              <p className="text-sm text-slate-600">
                {PROCEDURE_NOTICE} {PLATFORM_NOTICE}
              </p>
            </div>
            {result && (
              <>
                <AuditTrail result={result} />
                <div className="bg-white p-4 grid grid-cols-2 rounded-lg gap-3">
                  <CrossSection
                    thickness={result.designThicknessMm}
                    trackWidth={inputs.W}
                    subgradeType={form.subgradeType}
                    useReinforcement={form.useReinforcement}
                  />
                  <PlanView
                    thickness={result.designThicknessMm}
                    trackWidth={inputs.W}
                    trackLength={inputs.L1}
                  />
                </div>
                <RiskPreview inputs={inputs} result={result} />
                <ReviewCheckout form={form} inputs={inputs as DesignInputs} />
              </>
            )}
            <a
              className="block font-semibold underline py-3"
              href="https://www.temporaryworksconsulting.com/quote.html?need=working-platform-piling-mat"
            >
              Need it designed for you? Get a quote
            </a>
          </section>
        </div>
      </div>
    </main>
  );
}
