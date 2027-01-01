import { useState, useRef } from "react";
import {
  Mail,
  Copy,
  Download,
  Pencil,
  Printer,
  Info as InfoIcon,
} from "lucide-react";
import { PILING_RIGS, getRigById, rigProvenance } from "@shared/rig-database";
import { calculateDesign, validateInputs } from "@shared/bre470-calc";
import { PRELIMINARY } from "@shared/review";
import { CONTACT, PRICE, CONSULTANCY, QUOTE_URL } from "@shared/service";
import {
  emptyForm,
  readInputs,
  selectGeometry,
  type CalculatorForm,
  type NumericKey,
} from "@/lib/calculator-form";
import {
  describeBrief,
  blankInfo,
  infoLabels,
  incompleteReason,
  mailDraft,
  reference,
  validInfo,
  type Info,
} from "./brief";
import { SheetViewer } from "./Sheet";

export function downloadText(name: string, value: string) {
  const u = URL.createObjectURL(
    new Blob([value], { type: "text/plain;charset=utf-8" })
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
function HandOff({
  id,
  body,
  edit,
  reset,
}: {
  id: string;
  body: string;
  edit: () => void;
  reset: () => void;
}) {
  const [msg, set] = useState("");
  const draft = mailDraft(id, body);
  const [confirm, setConfirm] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      set("Brief copied. Paste it into your email to David.");
    } catch {
      set("Select the brief below and use your device’s Copy command.");
    }
  };
  return (
    <article className="handoff">
      <div className="handoff-main">
        <span className="kicker">Enquiry {id}</span>
        <h3>Send your brief to David Miller</h3>
        <p>
          Your draft is ready. Nothing has been sent or charged. Check the
          details, then send the email from your own account.
        </p>
        <p>
          {draft.attach
            ? "Download the brief and attach it to your email, or copy and paste it into the message."
            : "The button opens a draft with your project details. Check that the entire brief is included."}{" "}
          Attach the supplier load sheet, ground investigation and site plan if
          you have permission to share them.
        </p>
        <div className="actions">
          {draft.attach && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => downloadText(id + ".txt", body)}
            >
              <Download /> Save brief
            </button>
          )}
          <a className="btn primary" href={draft.href}>
            <Mail /> Open email to David
          </a>
        </div>
        <p className="muted">
          Using webmail? Send the brief to{" "}
          <a href={"mailto:" + CONTACT}>{CONTACT}</a> with the subject “Piling
          mat enquiry {id}”.
        </p>
        <div className="actions small-actions">
          <button type="button" onClick={copy}>
            <Copy /> Copy brief
          </button>
          {!draft.attach && (
            <button
              type="button"
              onClick={() => downloadText(id + ".txt", body)}
            >
              <Download /> Save brief
            </button>
          )}
          <button type="button" onClick={() => window.print()}>
            <Printer /> Print
          </button>
          <button type="button" onClick={edit}>
            <Pencil /> Edit details
          </button>
        </div>
        <p role="status">{msg}</p>
        <p className="notice">
          David will confirm scope, fee and timing before work starts. The
          standard pack costs {PRICE}. A bespoke assessment needs its own quote.
        </p>
        {confirm ? (
          <div className="actions">
            Clear this brief?
            <button type="button" className="link" onClick={reset}>
              Yes, clear
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setConfirm(false)}
            >
              Keep it
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="link"
            onClick={() => setConfirm(true)}
          >
            Start another project
          </button>
        )}
      </div>
      <div className="brief">
        <div className="stamp">{PRELIMINARY}</div>
        <pre tabIndex={0}>{body}</pre>
      </div>
    </article>
  );
}

const stepTitles = [
  "Plant & loads",
  "Ground & material",
  "Project details",
  "Send to David",
];
export function Project() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<CalculatorForm>(emptyForm);
  const [info, setInfo] = useState<Info>(blankInfo);
  const [error, fail] = useState("");
  const [id, setId] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const [consent, agree] = useState(false);
  const go = (n: number) => {
    fail("");
    setStep(n);
    requestAnimationFrame(() => {
      root.current?.focus({ preventScroll: true });
      root.current?.scrollIntoView({ block: "start" });
    });
  };
  const update = (x: Partial<CalculatorForm>) => {
    fail("");
    setForm({ ...form, ...x });
    agree(false);
  };
  const numbers = readInputs(form);
  const rig = getRigById(form.rigId);
  const problem = validateInputs(numbers);
  const result = calculateDesign(numbers);
  const refuses = result.status === "refuse";
  const bespoke = refuses && result.code !== "input";
  const widthError = problem?.field === "W" && problem.code === "scope";
  function submit() {
    if (step === 0) {
      if (
        [numbers.W, numbers.L1, numbers.L2, numbers.q1k, numbers.q2k].some(
          x => !Number.isFinite(x) || x < 0.01
        )
      )
        return fail(
          "Enter positive supplier dimensions and both pressures, each at least 0.01."
        );
      if (numbers.W > Math.min(numbers.L1, numbers.L2))
        return fail(
          "The track width exceeds an effective length. Check the units and the supplier sheet."
        );
    }
    if (step === 1) {
      if (refuses && (result.code === "input" || widthError))
        return fail(result.reason);
      const missing = incompleteReason(form);
      if (missing) return fail(missing);
    }
    if (step === 2) {
      if (!consent || !validInfo(info))
        return fail(
          "Complete the project and contact details and confirm you can share this information."
        );
      setId(reference());
    }
    go(step + 1);
  }
  function field(k: NumericKey, label: string, unit: string) {
    return (
      <label>
        {label}
        <span className="measure">
          <input
            name={k}
            autoComplete="off"
            value={form[k]}
            onChange={e => update({ [k]: e.target.value })}
            required
            maxLength={16}
            type="text"
            inputMode="decimal"
            pattern="(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)"
            title="Use a number with a decimal point if needed."
          />
          <span>{unit}</span>
        </span>
      </label>
    );
  }
  function yesNo(k: "unusualLoading" | "waterTableNear", label: string) {
    return (
      <label>
        {label}
        <select
          required
          name={k}
          value={form[k]}
          onChange={e => update({ [k]: e.target.value })}
        >
          <option value="">Choose one</option>
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </select>
      </label>
    );
  }
  function metadata(k: keyof Info, hint = "", auto = "off") {
    return (
      <label>
        {infoLabels[k]}
        {k === "notes" ? " (optional)" : ""}
        <input
          name={k}
          value={info[k]}
          required={k !== "notes"}
          placeholder={hint}
          type={k === "email" ? "email" : "text"}
          autoComplete={auto}
          maxLength={k === "notes" ? 300 : 110}
          onChange={e => {
            fail("");
            setInfo({ ...info, [k]: e.target.value });
            agree(false);
          }}
        />
      </label>
    );
  }
  function startOver() {
    setForm(emptyForm);
    setInfo(blankInfo);
    setId("");
    agree(false);
    go(0);
  }
  return (
    <div className="project" ref={root} tabIndex={-1}>
      <div className="steps" aria-label="Progress">
        {stepTitles.map((v, i) => (
          <button
            type="button"
            key={v}
            disabled={i >= step}
            aria-current={i === step ? "step" : undefined}
            onClick={() => {
              agree(false);
              go(i);
            }}
          >
            <span>{i + 1}</span>
            {v}
          </button>
        ))}
      </div>
      {step === 3 ? (
        <HandOff
          id={id}
          body={describeBrief({ reference: id, form, info })}
          edit={() => {
            agree(false);
            go(2);
          }}
          reset={startOver}
        />
      ) : (
        <div className="workbench">
          <form
            className="controls"
            key={step}
            onSubmit={e => {
              e.preventDefault();
              submit();
            }}
          >
            <h3>
              {
                [
                  "Your rig and load cases",
                  "Site and platform data",
                  "Your enquiry",
                ][step]
              }
            </h3>
            {step === 0 && (
              <>
                <p>
                  Use the supplier’s loading sheet for the exact operating
                  configuration. Choosing another rig clears both pressures.
                </p>
                <label>
                  Rig geometry
                  <select
                    name="rigId"
                    value={form.rigId}
                    onChange={e => update(selectGeometry(e.target.value))}
                  >
                    <option value="">Enter dimensions manually</option>
                    {PILING_RIGS.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.manufacturer + " " + r.model}
                      </option>
                    ))}
                  </select>
                </label>
                {rig && (
                  <p className="notice">
                    Indicative geometry only. {rigProvenance(rig)}. Verify all
                    three dimensions.
                  </p>
                )}
                {field("W", "Track width W", "m")}
                <fieldset>
                  <legend>Load case 1</legend>
                  <div className="pair">
                    {field("L1", "Effective length L1", "m")}
                    {field("q1k", "Pressure q1k", "kPa")}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>Load case 2</legend>
                  <div className="pair">
                    {field("L2", "Effective length L2", "m")}
                    {field("q2k", "Pressure q2k", "kPa")}
                  </div>
                </fieldset>
              </>
            )}
            {step === 1 && (
              <>
                <div className="pair">
                  {field("slopePercent", "Maximum slope", "%")}
                  {yesNo("unusualLoading", "Unusual loading?")}
                </div>
                <p className="hint">
                  Level ground is 0%. A gradient of 1 in 10 is 10%.
                </p>
                <label>
                  Subgrade
                  <select
                    name="subgradeType"
                    value={form.subgradeType}
                    onChange={e =>
                      update({
                        subgradeType: e.target
                          .value as CalculatorForm["subgradeType"],
                      })
                    }
                  >
                    <option value="cohesive">Cohesive</option>
                    <option value="granular">Granular</option>
                  </select>
                </label>
                {form.subgradeType === "cohesive" ? (
                  field("cu", "Undrained shear strength cu", "kPa")
                ) : (
                  <>
                    <div className="pair">
                      {field("phiSubgrade", "Ground angle", "°")}
                      {field("gammaSubgrade", "Effective weight", "kN/m³")}
                    </div>
                    {yesNo("waterTableNear", "Water table near formation?")}
                  </>
                )}
                <fieldset>
                  <legend>Platform material</legend>
                  <div className="pair">
                    {field("phiPlatform", "Friction angle", "°")}
                    {field("gammaPlatform", "Unit weight", "kN/m³")}
                  </div>
                </fieldset>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.useReinforcement}
                    onChange={e =>
                      update({ useReinforcement: e.target.checked })
                    }
                  />
                  Geosynthetic reinforcement
                </label>
                {form.useReinforcement &&
                  field("Tult", "Ultimate tensile strength Tult", "kN/m")}
                {bespoke && (
                  <p className="notice" role="status">
                    {result.reason} You can request bespoke advice with these
                    details.
                  </p>
                )}
              </>
            )}
            {step === 2 && (
              <>
                <p>
                  Use document names and revision references. If something is
                  missing, say “awaiting” so David can ask for it. Keep
                  confidential reports out of this form.
                </p>
                <div className="pair">
                  {metadata("name", "", "name")}
                  {metadata("company", "", "organization")}
                </div>
                {metadata("email", "", "email")}
                <div className="pair">
                  {metadata("project")}
                  {metadata("location")}
                </div>
                {metadata(
                  "configuration",
                  rig
                    ? rig.manufacturer + " " + rig.model + " and setup"
                    : "Rig, attachment, operating mode"
                )}
                {metadata("loading")}
                {metadata("ground")}
                {metadata("layout")}
                {metadata("material")}
                {metadata("notes", "Constraints or programme")}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={consent}
                    required
                    onChange={e => agree(e.target.checked)}
                  />
                  I have permission to share these details with David Miller for
                  this enquiry.
                </label>
                <p className="hint">
                  You choose when to send the draft.{" "}
                  <a
                    href={CONSULTANCY + "/privacy.html"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Consultancy privacy policy
                  </a>
                </p>
              </>
            )}
            {error && (
              <p role="alert" className="notice">
                {error}
              </p>
            )}
            <div className="actions">
              {step > 0 && (
                <button
                  type="button"
                  className="link"
                  onClick={() => go(step - 1)}
                >
                  Back
                </button>
              )}
              <button className="btn primary" type="submit">
                {step === 0
                  ? "Continue to ground data"
                  : step === 1
                    ? "Add project details"
                    : "Prepare free enquiry"}
              </button>
            </div>
            <a
              className="small-link"
              href={QUOTE_URL}
              rel="noreferrer"
              target="_blank"
            >
              Missing data? Ask David for help
            </a>
          </form>
          <div className="board">
            <div className="result">
              <div>
                <span className="eyeline">Your project</span>
                <h3>
                  {step === 0
                    ? "Track geometry"
                    : bespoke
                      ? "Bespoke review needed"
                      : refuses
                        ? "Enter site details"
                        : "Ready for David’s check"}
                </h3>
              </div>
            </div>
            <SheetViewer input={numbers} />
            <div className="board-note">
              <InfoIcon />
              <p>
                {step === 0
                  ? "The drawing updates as you enter dimensions. No site boundaries or track spacing are assumed."
                  : bespoke
                    ? result.reason
                    : refuses
                      ? "The design needs both load cases and project-specific data."
                      : "The calculation has run locally. David must check the evidence and design before releasing a thickness for this site."}
              </p>
            </div>
            {!refuses &&
              result.warnings.map(w => (
                <p className="notice" key={w}>
                  {w}
                </p>
              ))}
            <p className="privacy-note">
              Your entries stay in this tab until you share them. Refreshing
              clears the form. No account or payment required.
              <br />
              <a href="/piling-mat-checklist.pdf" download>
                Download a blank brief checklist (PDF)
              </a>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
