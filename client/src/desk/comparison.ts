import {
  calculateDesign,
  ENGINE_VERSION,
  type DesignResult,
} from "@shared/bre470-calc";
import { PRELIMINARY } from "@shared/review";
import { readInputs, emptyForm } from "@/lib/calculator-form";
import { incompleteReason } from "../trial/brief";

// A private comparison with independently prepared values, never a release gate.
export const cases = [
  ["cohesive", false],
  ["cohesive", true],
  ["granular", false],
  ["granular", true],
] as const;
export const expectedLabels = {
  Rs1: "Rs1 (kPa)",
  Rs2: "Rs2 (kPa)",
  Rp1: "Rp1 (kPa)",
  Rp2: "Rp2 (kPa)",
  Du1: "Du1 (m)",
  Du2: "Du2 (m)",
  governing: "Depth before rounding (m)",
  final: "Final thickness (mm)",
};
export type Quantity = keyof typeof expectedLabels;
export const quantities = Object.keys(expectedLabels) as Quantity[];
export function emptyCase(i: number) {
  if (!Number.isInteger(i) || !cases[i])
    throw Error("Select a supported case.");
  const [subgradeType, useReinforcement] = cases[i];
  return {
    source: "",
    revision: "",
    preparedBy: "",
    form: { ...emptyForm, subgradeType, useReinforcement },
    expected: Object.fromEntries(quantities.map(k => [k, ""])) as Record<
      Quantity,
      string
    >,
  };
}
export type Entry = ReturnType<typeof emptyCase>;
export function caseIndex(e: Entry) {
  return cases.findIndex(
    ([g, r]) => e.form.subgradeType === g && e.form.useReinforcement === r
  );
}
export function caseName(index: number) {
  const [ground, reinforced] = cases[index];
  return (
    (ground === "cohesive" ? "Cohesive" : "Granular") +
    " · " +
    (reinforced ? "reinforced" : "unreinforced")
  );
}
export function caseFileName(index: number) {
  const [ground, reinforced] = cases[index];
  return (
    "PM-comparison-" +
    ground +
    "-" +
    (reinforced ? "reinforced" : "unreinforced") +
    ".json"
  );
}
export function observed(r: DesignResult, k: Quantity) {
  if (k === "governing")
    return r.reinforcedThickness ?? r.unreinforcedThickness;
  if (k === "final") return r.designThicknessMm;
  const values = r.steps
    .flatMap(step => step.lines)
    .filter(line => line.symbol === k);
  if (
    values.length !== 1 ||
    typeof values[0].value !== "number" ||
    !Number.isFinite(values[0].value)
  )
    throw Error("Check the audit trail mapping for " + k);
  return values[0].value;
}
const decimal = (v: unknown) =>
  typeof v === "string" &&
  v.length <= 32 &&
  /^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(v) &&
  Number.isFinite(Number(v));
export function compare(e: Entry) {
  if (
    caseIndex(e) < 0 ||
    [e.source, e.preparedBy, e.revision].some(
      v =>
        typeof v !== "string" ||
        !v.trim() ||
        v.length > 150 ||
        /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    )
  )
    throw Error(
      "Record the source, revision and person who prepared the independent calculation."
    );
  const problem = incompleteReason(e.form);
  if (problem) throw Error(problem);
  const input = readInputs(e.form);
  for (const [key, val] of Object.entries(input)) {
    if (typeof val === "number" && !decimal(e.form[key as keyof typeof e.form]))
      throw Error("Use non-negative decimal numbers in the stated units.");
  }
  for (const k of quantities)
    if (!decimal(e.expected[k]))
      throw Error("Enter the independent value for " + expectedLabels[k] + ".");
  const result = calculateDesign(input);
  const rows =
    result.status === "refuse"
      ? []
      : quantities.map(k => {
          const expected = Number(e.expected[k]),
            actual = observed(result, k);
          return {
            key: k,
            label: expectedLabels[k],
            expected,
            actual,
            difference: actual - expected,
          };
        });
  return { result, rows };
}
export function exportCase(entry: Entry) {
  const { result, rows } = compare(entry);
  return JSON.stringify(
    {
      format: "PM-comparison-1",
      notice: PRELIMINARY,
      engine: ENGINE_VERSION,
      entry,
      comment:
        "Numerical comparison only. Investigate all differences and warnings. No acceptance threshold or engineering decision is implied.",
      comparison:
        result.status === "refuse"
          ? { refusal: result.reason }
          : { rows, warnings: result.warnings },
    },
    null,
    2
  );
}
// Only take whitelisted source values from disk. Ignore the previous report,
// check the case and units and always rerun against the current implementation.
export function readCase(text: string) {
  if (text.length > 32768)
    throw Error("Choose one comparison file under 32 KB.");
  const file = JSON.parse(text);
  if (
    file?.format !== "PM-comparison-1" ||
    file.notice !== PRELIMINARY ||
    !file.entry?.form ||
    !file.entry?.expected
  )
    throw Error("Choose a preliminary comparison file.");
  const e = file.entry;
  const item = emptyCase(caseIndex(e));
  for (const k of ["source", "revision", "preparedBy"] as const) item[k] = e[k];
  for (const k of quantities) item.expected[k] = e.expected[k];
  for (const k of Object.keys(item.form) as (keyof Entry["form"])[]) {
    if (k === "subgradeType" || k === "useReinforcement") continue;
    const val = e.form[k];
    if (typeof val !== "string" || val.length > 32 || (k === "rigId" && val))
      throw Error("Check the saved inputs.");
    item.form[k] = val;
  }
  compare(item);
  return item;
}
