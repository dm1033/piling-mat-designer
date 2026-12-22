import InteractiveFields from "@/components/InteractiveFields";
import { countEvent } from "@/lib/count";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  CircleDashed,
  OctagonAlert,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { calculateDesign, type DesignInputs } from "@shared/bre470-calc";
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
import { QUOTE_URL } from "@shared/service";
import AuditTrail from "@/components/AuditTrail";
import CalculatorFields from "@/components/CalculatorFields";
import ReviewCheckout from "@/components/ReviewCheckout";
import RiskPreview from "@/components/RiskPreview";
import PlatformDrawing from "@/components/PlatformDrawing";

function focusPart(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({
    block: element.matches("input,select") ? "center" : "start",
  });
}

function openAudit() {
  const audit = document.querySelector<HTMLDetailsElement>(
    ".calc-page .audit-trail"
  );
  if (!audit) return;
  audit.open = true;
  const final = audit.querySelector<HTMLDetailsElement>("details:last-child");
  if (final) final.open = true;
  audit.querySelector("summary")?.focus({ preventScroll: true });
  audit.scrollIntoView({ block: "start" });
}

export default function Calculator() {
  const [form, setForm] = useState<CalculatorForm>(emptyForm);
  const [saved, setSaved] = useState<CalculatorForm | null>(null);
  useEffect(() => setSaved(savedInputs()), []);
  const [confirmClear, setConfirmClear] = useState(false);
  const inputs = useMemo(() => readInputs(form), [form]);
  const checked = useMemo(() => calculateDesign(inputs), [inputs]);
  const result = checked.status === "refuse" ? null : checked;
  // Live typing is one calculation run. Start a new count only after reset
  // or a fresh visit, and never transmit any field or result.
  const counted = useRef(false);
  useEffect(() => {
    if (!result || counted.current) return;
    const timer = window.setTimeout(() => {
      counted.current = true;
      countEvent("calculation_run");
    }, 650);
    return () => window.clearTimeout(timer);
  }, [result]);
  const problem = checked.status === "refuse" ? checked : null;
  const missing =
    problem?.code === "input" &&
    problem.field &&
    !form[problem.field as keyof CalculatorForm];
  const state = missing ? "waiting" : checked.status;
  const status = missing
    ? "Awaiting inputs"
    : problem
      ? problem.code === "input"
        ? "Check entry"
        : "Outside scope"
      : result?.status === "warning"
        ? "Review warnings"
        : "Scope checks passed";
  const Status = missing
    ? CircleDashed
    : problem
      ? OctagonAlert
      : result?.status === "warning"
        ? TriangleAlert
        : CircleCheck;
  const next = problem?.field || "result";
  const finalLine = result?.steps
    .at(-1)
    ?.lines.find(line => line.symbol === "D");
  const formula =
    finalLine && `${finalLine.formula} = ${finalLine.substitution} mm`;
  function update(fields: Partial<CalculatorForm>) {
    setForm(current => ({ ...current, ...fields }));
    setConfirmClear(false);
  }
  function discard() {
    setSaved(null);
    forgetInputs();
  }
  function reset() {
    counted.current = false;
    discard();
    setConfirmClear(false);
    setForm(emptyForm);
    focusPart("slopePercent");
  }
  return (
    <div className="calc-page tw-wrap" data-state={state}>
      <header className="calc-head">
        <div>
          <p className="tw-eyebrow">
            BRE470 <span aria-hidden>/</span> Appendix A
          </p>
          <h1>Piling mat calculator</h1>
          <p>
            Calculate a preliminary thickness with reference to BR 470 (BRE
            2004). Results update as you type.
          </p>
        </div>
        {confirmClear ? (
          <div className="calc-confirm" role="group" aria-label="Confirm reset">
            <button onClick={reset}>Clear all inputs</button>
            <button onClick={() => setConfirmClear(false)}>Cancel</button>
          </div>
        ) : (
          <button
            type="button"
            className="calc-reset"
            onClick={() => setConfirmClear(true)}
          >
            <RotateCcw size={16} aria-hidden />
            Reset
          </button>
        )}
      </header>
      {saved && (
        <div className="calc-restore">
          <p>
            This tab has entries from your last sign-in or checkout. Confirm
            that the site and supplier sheet still apply before restoring.
          </p>
          <button
            className="tw-button"
            onClick={() => {
              setForm(saved);
              discard();
              focusPart("slopePercent");
            }}
          >
            Restore my entries
          </button>
          <button onClick={discard} className="underline">
            Discard
          </button>
        </div>
      )}
      <div className="calc-grid">
        <div className="calc-left">
          <form
            className="calc-panel"
            aria-label="Calculation inputs"
            onSubmit={e => {
              e.preventDefault();
              focusPart(next);
            }}
          >
            <InteractiveFields>
              <CalculatorFields
                form={form}
                update={update}
                problem={missing ? null : problem}
              />
              <button className="calc-submit">
                {problem?.field ? "Go to next input" : "View result"}{" "}
                <ArrowRight size={18} aria-hidden />
              </button>
            </InteractiveFields>
          </form>
          <div className="calc-notes">
            <p>
              {GROUND_NOTICE} {PROCEDURE_NOTICE}
            </p>
            <p>{PLATFORM_NOTICE}</p>
            <a className="calc-help" href={QUOTE_URL}>
              Need it designed for you? Get a quote{" "}
              <ArrowUpRight size={17} aria-hidden />
            </a>
          </div>
        </div>
        <section
          id="result"
          className="calc-right"
          aria-label="Preliminary result"
          tabIndex={-1}
        >
          <div className="calc-live">
            <div className="calc-status-line">
              <h2>Platform thickness</h2>
              <span>
                <Status size={18} aria-hidden />
                {status}
              </span>
            </div>
            <div aria-live="polite" aria-atomic="true" className="sr-only">
              {status}. {problem?.reason || result?.summary}{" "}
              {result?.warnings.join(" ")} {PRELIMINARY}
            </div>
            <div className="calc-summary">
              {result ? (
                <button
                  className="calc-number"
                  type="button"
                  onClick={openAudit}
                  title={formula}
                >
                  {result.designThicknessMm}
                  <span>mm</span>
                  <span className="sr-only">
                    Open calculation audit trail. {formula}
                  </span>
                </button>
              ) : (
                <p className="calc-number" aria-label="No thickness available">
                  —<span>mm</span>
                </p>
              )}
              {result ? (
                <div className="calc-context">
                  <p>
                    {inputs.useReinforcement ? "Reinforced" : "Unreinforced"} ·{" "}
                    {inputs.subgradeType} ground
                  </p>
                  <div className="calc-links">
                    <button type="button" onClick={openAudit}>
                      Show calculation
                      <ArrowDown size={15} aria-hidden />
                    </button>
                    <button type="button" onClick={() => focusPart("review")}>
                      Review options
                      <ArrowDown size={15} aria-hidden />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="calc-context">
                  <p>{problem?.reason}</p>
                  {problem?.field && (
                    <button type="button" onClick={() => focusPart(next)}>
                      {missing ? "Go to next input" : "Check this input"}
                      <ArrowRight size={15} aria-hidden />
                    </button>
                  )}
                </div>
              )}
            </div>
            {result?.warnings.map(w => (
              <p className="calc-caution" key={w}>
                {w}
              </p>
            ))}
            <p className="review-mark">{PRELIMINARY}</p>
          </div>
          <PlatformDrawing
            inputs={inputs}
            thickness={result?.designThicknessMm}
          />
        </section>
      </div>
      {result && (
        <div className="calc-more">
          <div className="calc-detail">
            <AuditTrail result={result} />
            <RiskPreview inputs={inputs} result={result} />
          </div>
          <ReviewCheckout form={form} inputs={inputs as DesignInputs} />
        </div>
      )}
      <button
        className="calc-dock"
        type="button"
        onClick={() => focusPart(next)}
      >
        <span className="tw-wrap">
          <span>
            <Status size={17} aria-hidden />
            {status}
          </span>
          <strong>
            {result
              ? result.designThicknessMm + " mm"
              : problem?.field
                ? "Go to input"
                : "Details"}
            <ArrowRight size={18} aria-hidden />
          </strong>
          <small>{PRELIMINARY}</small>
        </span>
      </button>
    </div>
  );
}
