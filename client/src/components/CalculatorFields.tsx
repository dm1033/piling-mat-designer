import type { Refusal } from "@shared/bre470-calc";
import type {
  CalculatorForm,
  NumericKey,
  UpdateForm,
} from "@/lib/calculator-form";
import RigSelector from "./RigSelector";
import type { ReactNode } from "react";

function FieldSet({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="calc-group">
      <legend>
        <span>{number}</span>
        {title}
      </legend>
      <div className="space-y-4">{children}</div>
    </fieldset>
  );
}

export default function CalculatorFields({
  form,
  update,
  problem,
}: {
  form: CalculatorForm;
  update: UpdateForm;
  problem: Refusal | null;
}) {
  const field = (
    key: NumericKey,
    label: string,
    unit: string,
    hint?: string
  ) => (
    <div className="min-w-0 space-y-2">
      <label className="calc-label" htmlFor={key}>
        {label}
        <span className="sr-only"> in {unit}</span>
      </label>
      <div className="calc-measure">
        <input
          className="calc-control"
          id={key}
          name={key}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          maxLength={24}
          aria-invalid={problem?.field === key || undefined}
          aria-describedby={
            problem?.field === key
              ? key + "-problem"
              : hint
                ? key + "-hint"
                : undefined
          }
          value={form[key]}
          onChange={e => update({ [key]: e.target.value })}
        />
        <span aria-hidden>{unit}</span>
      </div>
      {problem?.field === key && (
        <p className="calc-error" id={key + "-problem"}>
          {problem.reason}
        </p>
      )}
      {hint && (
        <p id={key + "-hint"} className="text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  );
  const condition = (
    key: "unusualLoading" | "waterTableNear",
    label: string
  ) => (
    <div className="space-y-2">
      <label className="calc-label" htmlFor={key}>
        {label}
      </label>
      <select
        id={key}
        aria-invalid={problem?.field === key || undefined}
        aria-describedby={problem?.field === key ? key + "-problem" : undefined}
        className="calc-control"
        value={form[key]}
        onChange={e => update({ [key]: e.target.value })}
      >
        <option value="">Select a condition</option>
        <option value="no">No</option>
        <option value="yes">Yes</option>
      </select>
      {problem?.field === key && (
        <p className="calc-error" id={key + "-problem"}>
          {problem.reason}
        </p>
      )}
    </div>
  );
  return (
    <>
      <FieldSet title="Site conditions" number="01">
        {field(
          "slopePercent",
          "Maximum slope",
          "%",
          "Enter 0 for level ground. 10% is 1 in 10."
        )}
        {condition("unusualLoading", "Any unusual loading?")}
        <p className="text-sm text-slate-600">
          Only routine tracked plant loading with two supplier load cases is in
          scope.
        </p>
      </FieldSet>
      <FieldSet title="Subgrade" number="02">
        <div className="calc-segments" role="group" aria-label="Subgrade type">
          {(["cohesive", "granular"] as const).map(type => (
            <button
              key={type}
              type="button"
              aria-pressed={form.subgradeType === type}
              onClick={() => update({ subgradeType: type })}
            >
              {type === "cohesive" ? "Cohesive" : "Granular"}
            </button>
          ))}
        </div>
        {form.subgradeType === "cohesive" ? (
          field(
            "cu",
            "Undrained shear strength, cu",
            "kPa",
            "Use project investigation data. Range 20–80 kPa."
          )
        ) : (
          <>
            {field(
              "phiSubgrade",
              "Shearing resistance, φ′s",
              "°",
              "Ground angle range 25–45°."
            )}
            {field("gammaSubgrade", "Effective unit weight, γ′s", "kN/m³")}
            {condition("waterTableNear", "Water table near formation?")}
          </>
        )}
      </FieldSet>
      <FieldSet title="Platform material" number="03">
        <div className="calc-pair">
          {field("phiPlatform", "Angle, φ′p", "°")}
          {field("gammaPlatform", "Unit weight, γp", "kN/m³")}
        </div>
        <p className="text-sm text-slate-600">
          Use specified material data. Platform angle range 35–45°.
        </p>
        <label className="inline-flex min-h-12 items-center gap-3 font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={form.useReinforcement}
            className="size-5"
            onChange={e => update({ useReinforcement: e.target.checked })}
          />
          Geosynthetic reinforcement
        </label>
        {form.useReinforcement &&
          field("Tult", "Ultimate tensile strength, Tult", "kN/m")}
      </FieldSet>
      <FieldSet title="Track geometry" number="04">
        <RigSelector update={update} rigId={form.rigId} />
        {field("W", "Track width, W", "m")}
        <div className="calc-pair">
          {field("L1", "Length L1", "m")}
          {field("L2", "Length L2", "m")}
        </div>
        <p className="text-sm text-slate-600">
          Use the effective contact length for each loading case.
        </p>
      </FieldSet>
      <FieldSet title="Supplier loads" number="05">
        <p className="text-sm text-slate-600">
          Enter both characteristic track pressures from the rig supplier’s
          loading sheet for this configuration.
        </p>
        <div className="calc-pair">
          {field("q1k", "Case 1, q1k", "kPa")}
          {field("q2k", "Case 2, q2k", "kPa")}
        </div>
      </FieldSet>
    </>
  );
}
