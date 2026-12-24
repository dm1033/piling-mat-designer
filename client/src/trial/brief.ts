import {
  calculateDesign,
  ENGINE_VERSION,
  LIMITS,
  type DesignInputs,
} from "@shared/bre470-calc";
import { CONTACT } from "@shared/service";
import { PRELIMINARY } from "@shared/review";
import { getRigById, rigProvenance } from "@shared/rig-database";
import {
  emptyForm,
  readInputs,
  type CalculatorForm,
} from "@/lib/calculator-form";

// Only the regression fixtures and pressure comparison in bre470-calc.test.ts.
// No company data, default soil parameters or pressure guesses in a project.
export function example(
  granular: boolean,
  reinforced: boolean,
  comparison: boolean
): DesignInputs {
  const common = {
    slopePercent: 0,
    unusualLoading: false,
    phiPlatform: 40,
    gammaPlatform: 20,
    useReinforcement: reinforced,
    ...(reinforced ? { Tult: 30 } : {}),
  };
  const factor = comparison ? 1.5 : 1;
  return granular
    ? {
        ...common,
        subgradeType: "granular",
        phiSubgrade: 35,
        gammaSubgrade: 20,
        W: 0.8,
        L1: 4,
        L2: 3.5,
        q1k: 150 * factor,
        q2k: 200 * factor,
        waterTableNear: false,
      }
    : {
        ...common,
        subgradeType: "cohesive",
        cu: 40,
        W: 0.7,
        L1: 3.6,
        L2: 3.1,
        q1k: 140 * factor,
        q2k: 190 * factor,
      };
}

export const blankInfo = {
  name: "",
  company: "",
  email: "",
  project: "",
  location: "",
  configuration: "",
  loading: "",
  ground: "",
  layout: "",
  material: "",
  notes: "",
};
export type Info = typeof blankInfo;
export type Brief = { reference: string; info: Info; form: CalculatorForm };
export const infoLabels: Record<keyof Info, string> = {
  name: "Name",
  company: "Company",
  email: "Email",
  project: "Project",
  location: "Site / postcode",
  configuration: "Plant and configuration",
  loading: "Supplier load sheet and revision",
  ground: "Ground investigation reference",
  layout: "Site layout reference",
  material: "Platform material reference",
  notes: "Further information",
};
export const inputLabels: Record<keyof CalculatorForm, string> = {
  subgradeType: "Subgrade",
  cu: "Undrained strength cu (kPa)",
  phiSubgrade: "Ground friction angle (deg)",
  gammaSubgrade: "Ground unit weight (kN/m3)",
  waterTableNear: "High groundwater",
  phiPlatform: "Platform friction angle (deg)",
  gammaPlatform: "Platform unit weight (kN/m3)",
  useReinforcement: "Reinforcement",
  Tult: "Tult (kN/m)",
  slopePercent: "Max slope (%)",
  unusualLoading: "Unusual loading",
  rigId: "Catalogue ID",
  W: "Track width W (m)",
  L1: "Length L1 (m)",
  L2: "Length L2 (m)",
  q1k: "Pressure q1k (kPa)",
  q2k: "Pressure q2k (kPa)",
};
const keys = <T extends object>(o: T) => Object.keys(o) as Array<keyof T>;
const clean = (s: string) =>
  s
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\s]+/g, " ")
    .trim();
const meta = (s: string) => clean(s).slice(0, 320);
export function reference() {
  return (
    "PM-" +
    Array.from(crypto.getRandomValues(new Uint8Array(6)), v =>
      v.toString(16).padStart(2, "0")
    )
      .join("")
      .toUpperCase()
  );
}
export function validInfo(info: Info) {
  return (
    keys(infoLabels).every(k => k === "notes" || !!clean(info[k])) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email.trim())
  );
}
// A scope refusal can arrive before the engine reaches the other fields.
// Still require a complete enquiry when the case needs bespoke assessment.
export function incompleteReason(form: CalculatorForm): string | undefined {
  const p = readInputs(form);
  if (
    Object.values(p).some(
      v => v === undefined || (typeof v === "number" && !Number.isFinite(v))
    )
  )
    return "Complete all plant, ground and material inputs.";
  if (
    [
      p.W,
      p.L1,
      p.L2,
      p.q1k,
      p.q2k,
      ...(p.useReinforcement ? [p.Tult ?? NaN] : []),
    ].some(v => !Number.isFinite(v) || v < LIMITS.positiveMinimum)
  )
    return "Check the positive dimensions, supplier pressures and any reinforcement strength.";
  if (p.W > Math.min(p.L1, p.L2))
    return "Check the width and both loaded lengths against the supplier sheet.";
}
export function describeBrief({ info, form, reference }: Brief) {
  if (!validInfo(info) || !/^PM-[0-9A-F]{12}$/.test(reference))
    throw new Error("Check your project and contact details.");
  const missing = incompleteReason(form);
  if (missing) throw new Error(missing);
  const result = calculateDesign(readInputs(form));
  if (result.status === "refuse" && result.code === "input")
    throw new Error(result.reason);
  const rig = getRigById(form.rigId);
  const label = (k: keyof CalculatorForm) => {
    if (k === "rigId") return true;
    if (["cu"].includes(k)) return form.subgradeType === "cohesive";
    if (["phiSubgrade", "gammaSubgrade", "waterTableNear"].includes(k))
      return form.subgradeType === "granular";
    if (k === "Tult") return form.useReinforcement;
    return true;
  };
  const lines = [
    "PILING MAT ENQUIRY / " + reference,
    PRELIMINARY,
    "Please confirm scope, fee and timing before starting any work.",
    "",
    ...keys(infoLabels).map(k => infoLabels[k] + ": " + meta(info[k])),
    "",
    ...keys(inputLabels)
      .filter(label)
      .map(
        k =>
          inputLabels[k] +
          ": " +
          (k === "useReinforcement"
            ? form[k]
              ? "yes"
              : "no"
            : clean(String(form[k])))
      ),
    "Geometry source: " +
      (rig
        ? rigProvenance(rig) + " (check supplied dimensions)"
        : "Manual entry"),
    "Engine: " + ENGINE_VERSION,
    ...(result.status === "refuse"
      ? ["Bespoke assessment requested. " + result.reason]
      : ["For David Miller to check. Design pending.", ...result.warnings]),
    "END / " + reference,
  ];
  return lines.join("\r\n");
}

// Parse text only, never HTML, URLs, executable content or user-supplied results.
// Recompute from the original inputs at review time. A reference is not proof
// of identity, payment, evidence, review or issue.
export function importBrief(body: string): Brief {
  const invalid = () => {
    throw new Error(
      "Use a complete, unchanged enquiry from the project form. Verify its source before reviewing."
    );
  };
  if (body.length > 16_384) return invalid();
  const rows = body.replace(/\r\n?/g, "\n").split("\n");
  const header = rows.findIndex(s =>
    /^PILING MAT ENQUIRY \/ PM-[0-9A-F]{12}$/.test(s)
  );
  if (header < 0) return invalid();
  const id = rows[header].slice(-15);
  const end = rows.indexOf("END / " + id, header);
  if (
    end < 0 ||
    rows.filter(l => l.startsWith("PILING MAT ENQUIRY / ")).length !== 1
  )
    return invalid();
  const data = rows.slice(header + 1, end);
  const value = (label: string) => {
    const found = data.filter(l => l.startsWith(label + ":"));
    if (found.length > 1) return invalid();
    return found.length ? clean(found[0].slice(label.length + 1)) : "";
  };
  const info = { ...blankInfo },
    form = { ...emptyForm };
  for (const k of keys(infoLabels)) info[k] = value(infoLabels[k]);
  for (const k of keys(inputLabels)) {
    const v = value(inputLabels[k]);
    if (k === "useReinforcement") {
      if (!["yes", "no"].includes(v)) return invalid();
      form[k] = v === "yes";
    } else if (k === "subgradeType") {
      if (v !== "cohesive" && v !== "granular") return invalid();
      form[k] = v;
    } else if (k === "rigId") {
      if (v && !getRigById(v)) return invalid();
      form[k] = v;
    } else {
      if (v.length > 16) return invalid();
      form[k] = v;
    }
  }
  const brief = { info, form, reference: id };
  const canonical = describeBrief(brief).split("\r\n");
  // A changed outcome or omitted field must be reconciled with the customer.
  const sent = rows.slice(header, end + 1);
  if (
    sent.length !== canonical.length ||
    sent.some((s, i) => s.trimEnd() !== canonical[i].trimEnd())
  )
    return invalid();
  return brief;
}
export function mailDraft(id: string, body: string) {
  if (!/^PM-[0-9A-F]{12}$/.test(id)) throw new Error("Invalid reference");
  const prefix =
    "mailto:" +
    CONTACT +
    "?subject=" +
    encodeURIComponent("Piling mat enquiry " + id) +
    "&body=";
  const full = prefix + encodeURIComponent(body);
  if (full.length <= 1900) return { href: full, attach: false };
  return {
    href:
      prefix +
      encodeURIComponent(
        "Please see the attached project brief " +
          id +
          ". Please confirm scope, fee and timing before starting work."
      ),
    attach: true,
  };
}
