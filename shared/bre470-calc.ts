/**
 * BRE470 calculator, with reference to BR 470 (BRE 2004), Appendix A.
 * This module has no dependencies on the browser, Node, a framework or a clock.
 * All engineering equations and table entries come from the existing calculator
 * at d74a29d. They have NOT been independently verified. David must confirm the
 * references, applicability and worked examples against his licensed copy.
 * Screens can refuse a result. They must never adjust an input to make it fit.
 */

export const ENGINE_VERSION = "br470-preliminary-1";
const APPENDIX = "BR 470 (BRE 2004) Appendix A";
const PENDING = "TO CONFIRM";

// BR 470 (BRE 2004) Appendix A, Table A1 attribution TO CONFIRM.
export const N_GAMMA_TABLE: Readonly<Record<number, number>> = Object.freeze({
  25: 10.9,
  30: 22.4,
  35: 48,
  40: 109,
  45: 272,
  50: 763,
});
// BR 470 (BRE 2004) Appendix A, Table A2 attribution TO CONFIRM.
export const KP_TAN_DELTA_TABLE: Readonly<Record<number, number>> =
  Object.freeze({
    35: 3.1,
    40: 5.5,
    45: 10,
  });

// These are software intake limits used by the existing static site, not
// recommended properties. BR 470 (BRE 2004) applicability limits TO CONFIRM.
export const LIMITS = Object.freeze({
  cu: Object.freeze([20, 80] as const),
  phiSubgrade: Object.freeze([25, 45] as const),
  phiPlatform: Object.freeze([35, 45] as const),
  gammaPlatform: Object.freeze([1, 30] as const),
  gammaSubgrade: Object.freeze([1, 30] as const),
  positiveMinimum: 0.01,
  maxSlopePercent: 10,
  exclusiveThicknessMm: 3000,
} as const);

interface CommonInputs {
  W: number; // track width in metres
  L1: number;
  L2: number; // effective contact length per case in metres
  q1k: number;
  q2k: number; // characteristic track pressures in kPa
  phiPlatform: number; // degrees
  gammaPlatform: number; // kN/m³
  slopePercent: number; // absolute maximum gradient, 0 for level
  unusualLoading: boolean; // no implied answer
  useReinforcement: boolean;
  Tult?: number; // kN/m
}
export interface CohesiveInputs extends CommonInputs {
  subgradeType: "cohesive";
  cu: number; // kPa
}
export interface GranularInputs extends CommonInputs {
  subgradeType: "granular";
  phiSubgrade: number; // degrees
  gammaSubgrade: number; // effective unit weight, kN/m³
  waterTableNear: boolean;
}
export type DesignInputs = CohesiveInputs | GranularInputs;
export type SubgradeType = DesignInputs["subgradeType"];

export interface AuditLine {
  symbol: string;
  formula: string;
  substitution: string;
  value: number | boolean;
  unit: string;
}
export interface CalculationStep {
  id: string;
  title: string;
  reference: string;
  lines: AuditLine[];
}
export interface DesignResult {
  status: "pass" | "warning";
  engineVersion: string;
  platformRequired: true;
  platformMaterialAdequate: true;
  unreinforcedThickness: number;
  unreinforcedThicknessMm: number;
  reinforcedThickness?: number;
  designThickness: number;
  designThicknessMm: number;
  steps: CalculationStep[];
  warnings: string[];
  summary: string;
}
export interface Refusal {
  status: "refuse";
  code: "input" | "scope" | "material" | "no-platform" | "search" | "numeric";
  reason: string;
  field?: string;
}
export type CalculationOutcome = DesignResult | Refusal;

function refuse(
  code: Refusal["code"],
  reason: string,
  field?: string
): Refusal {
  return {
    status: "refuse",
    code,
    reason:
      code === "input" ? reason : reason + " Bespoke assessment required.",
    ...(field ? { field } : {}),
  };
}
const finite = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n);
export function validateInputs(raw: unknown): Refusal | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return refuse("input", "Enter the project inputs.");
  const input = raw as Record<string, unknown>;
  if (input.subgradeType !== "cohesive" && input.subgradeType !== "granular")
    return refuse(
      "input",
      "Choose cohesive or granular ground.",
      "subgradeType"
    );
  if (!finite(input.slopePercent) || input.slopePercent < 0)
    return refuse(
      "input",
      "Enter the maximum slope as a non-negative percentage.",
      "slopePercent"
    );
  // User-specified 1 in 10 limit (10%). BR 470 (BRE 2004) reference TO CONFIRM.
  if (input.slopePercent > LIMITS.maxSlopePercent)
    return refuse(
      "scope",
      "The slope is steeper than 1 in 10 (10%).",
      "slopePercent"
    );
  if (typeof input.unusualLoading !== "boolean")
    return refuse(
      "input",
      "Confirm whether loading is unusual.",
      "unusualLoading"
    );
  if (input.unusualLoading)
    return refuse(
      "scope",
      "Unusual loading is outside the two routine load cases.",
      "unusualLoading"
    );
  if (input.subgradeType === "granular") {
    if (typeof input.waterTableNear !== "boolean")
      return refuse(
        "input",
        "Confirm the granular groundwater condition.",
        "waterTableNear"
      );
    if (input.waterTableNear)
      return refuse(
        "scope",
        "This calculator cannot model a high water table in granular ground.",
        "waterTableNear"
      );
  }
  if (typeof input.useReinforcement !== "boolean")
    return refuse(
      "input",
      "Specify whether reinforcement is proposed.",
      "useReinforcement"
    );
  const limits: [
    "cu" | "phiSubgrade" | "gammaSubgrade" | "phiPlatform" | "gammaPlatform",
    string,
    string,
  ][] = [];
  if (input.subgradeType === "cohesive")
    limits.push(["cu", "Undrained shear strength cu", "kPa"]);
  else
    limits.push(
      ["phiSubgrade", "Ground angle", "°"],
      ["gammaSubgrade", "Ground unit weight", "kN/m³"]
    );
  limits.push(
    ["phiPlatform", "Platform angle", "°"],
    ["gammaPlatform", "Platform unit weight", "kN/m³"]
  );
  for (const [key, label, unit] of limits) {
    const [min, max] = LIMITS[key];
    const value = input[key];
    if (!finite(value))
      return refuse("input", `Enter ${label.toLowerCase()} in ${unit}.`, key);
    if (value < min || value > max)
      return refuse("scope", `${label} is outside ${min}–${max} ${unit}.`, key);
  }
  const positive = [
    ["W", "track width"],
    ["L1", "case 1 contact length"],
    ["L2", "case 2 contact length"],
    ["q1k", "case 1 pressure from the supplier"],
    ["q2k", "case 2 pressure from the supplier"],
  ];
  if (input.useReinforcement || input.Tult !== undefined)
    positive.push(["Tult", "reinforcement strength"]);
  for (const [key, label] of positive) {
    const value = input[key];
    if (!finite(value) || value < LIMITS.positiveMinimum)
      return refuse(
        "input",
        `Enter ${label} (minimum ${LIMITS.positiveMinimum}).`,
        key
      );
  }
  const { W, L1, L2 } = input as unknown as DesignInputs;
  if (W > L1 || W > L2)
    return refuse(
      "scope",
      "Track width exceeds an effective loaded length.",
      "W"
    );
  return null;
}

// Preserve full unrounded intermediate values and the precise substituted
// numbers. Display formatting must never feed back into the calculation.
function section(id: string, title: string, clause: string): CalculationStep {
  return {
    id,
    title,
    reference: `${APPENDIX} · ${clause} · ${PENDING}`,
    lines: [],
  };
}
function line<T extends number | boolean>(
  step: CalculationStep,
  symbol: string,
  formula: string,
  substitution: string,
  value: T,
  unit: string
): T {
  if (typeof value === "number" && !Number.isFinite(value))
    throw new RangeError("Non-finite intermediate");
  step.lines.push({ symbol, formula, substitution, value, unit });
  return value;
}
const ratioUnit = "dimensionless";
const checkUnit = "logical";
export function auditValue(line: AuditLine) {
  return typeof line.value === "boolean"
    ? line.value
      ? "Yes"
      : "No"
    : String(line.value) + " " + line.unit;
}

// BR 470 (BRE 2004) Appendix A Tables A1/A2, including whether linear
// interpolation is appropriate, TO CONFIRM. Never clamp beyond the data.
function lookup(
  step: CalculationStep,
  table: Readonly<Record<number, number>>,
  tableName: string,
  angle: number,
  symbol: string
) {
  const keys = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);
  const pos = keys.findIndex(k => k >= angle);
  if (!finite(angle) || pos < 0 || angle < keys[0])
    throw new RangeError("Outside table");
  const high = keys[pos];
  if (high === angle)
    return line(
      step,
      symbol,
      `Table ${tableName}(φ′)`,
      `Table ${tableName}(${angle}°)`,
      table[angle],
      ratioUnit
    );
  const low = keys[pos - 1];
  const left = table[low],
    right = table[high];
  // BR 470 (BRE 2004) Appendix A, interpolation rule TO CONFIRM.
  const ratio = line(
    step,
    `t (${symbol})`,
    "(φ′ − φlo) / (φhi − φlo)",
    `(${angle} − ${low}) / (${high} − ${low})`,
    (angle - low) / (high - low),
    ratioUnit
  );
  return line(
    step,
    symbol,
    `Table ${tableName} · flo + t × (fhi − flo)`,
    `${left} + ${ratio} × (${right} − ${left})`,
    left + ratio * (right - left),
    ratioUnit
  );
}

export function calculateDesign(raw: unknown): CalculationOutcome {
  const problem = validateInputs(raw);
  if (problem) return problem;
  try {
    return calculate(raw as DesignInputs);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return refuse(
      "numeric",
      "The inputs do not give a finite calculation in this range."
    );
  }
}

function calculate(input: DesignInputs): CalculationOutcome {
  const {
    W,
    L1,
    L2,
    q1k,
    q2k,
    gammaPlatform: gammaP,
    phiPlatform: phiP,
  } = input;
  const cohesive = input.subgradeType === "cohesive";
  const clause = cohesive ? "A2" : "A3";
  const steps: CalculationStep[] = [];
  const warnings: string[] = [];
  const add = (id: string, title: string, reference = clause) => {
    const step = section(id, title, reference);
    steps.push(step);
    return step;
  };
  const initial = add("inputs", "Project inputs and scope");
  // BR 470 (BRE 2004) Appendix A, design values and factors TO CONFIRM.
  const source = (name: string, value: number | boolean, unit: string) =>
    line(initial, name, "Input", String(value), value, unit);
  source("Slope", input.slopePercent, "%");
  source("Unusual loading", input.unusualLoading, checkUnit);
  source("W", W, "m");
  source("L1", L1, "m");
  source("L2", L2, "m");
  source("q1k", q1k, "kPa");
  source("q2k", q2k, "kPa");
  if (cohesive) source("cu", input.cu, "kPa");
  else {
    source("φ′s", input.phiSubgrade, "°");
    source("γ′s", input.gammaSubgrade, "kN/m³");
    source("High water", input.waterTableNear, checkUnit);
  }
  source("φ′p", phiP, "°");
  source("γp", gammaP, "kN/m³");
  source("Reinforcement", input.useReinforcement, checkUnit);
  if (input.useReinforcement) source("Tult", input.Tult!, "kN/m");
  const factors = add(
    "factors",
    "Bearing and shape factors",
    clause + " and Tables A1/A2"
  );
  // BR 470 (BRE 2004) Appendix A A2, cohesive bearing factor TO CONFIRM.
  const Nc = cohesive
    ? line(factors, "Nc", "Bearing factor", "5.14", 5.14, ratioUnit)
    : undefined;
  // BR 470 (BRE 2004) Appendix A A2/A3 Tables A1/A2, factors TO CONFIRM.
  const Ns = cohesive
    ? undefined
    : lookup(factors, N_GAMMA_TABLE, "A1", input.phiSubgrade, "Nγs");
  const Np = lookup(factors, N_GAMMA_TABLE, "A1", phiP, "Nγp");
  const K = lookup(factors, KP_TAN_DELTA_TABLE, "A2", phiP, "Kp·tanδ");
  if (!N_GAMMA_TABLE[phiP] || (!cohesive && !N_GAMMA_TABLE[input.phiSubgrade]))
    warnings.push(
      "An angle lies between table entries. The reviewer must check the interpolation against the licensed guidance."
    );
  const sub = add(
    "subgrade",
    "Subgrade resistance and load cases",
    clause + " (d)"
  );
  const platform = add("material", "Platform material checks", clause + " (e)");
  // BR 470 (BRE 2004) Appendix A, loading factors for both cases TO CONFIRM.
  const cases = [
    {
      L: L1,
      q: q1k,
      i: 1,
      subFactor: 2,
      platformFactor: 1.6,
      reducedFactor: 1.25,
    },
    {
      L: L2,
      q: q2k,
      i: 2,
      subFactor: 1.5,
      platformFactor: 1.2,
      reducedFactor: 1.05,
    },
  ].map(c => {
    const { i, L, q, subFactor, platformFactor } = c;
    // BR 470 (BRE 2004) Appendix A A2/A3, shape factors sc, sγ and sp TO CONFIRM.
    const ratio = line(
      factors,
      `W/L${i}`,
      "W / L",
      `${W} / ${L}`,
      W / L,
      ratioUnit
    );
    const sc = cohesive
      ? line(
          factors,
          `sc${i}`,
          "1 + 0.2 × W/L",
          `1 + 0.2 × ${ratio}`,
          1 + 0.2 * ratio,
          ratioUnit
        )
      : undefined;
    const sg = line(
      factors,
      `sγ${i}`,
      "1 − 0.3 × W/L",
      `1 − 0.3 × ${ratio}`,
      1 - 0.3 * ratio,
      ratioUnit
    );
    const sp = line(
      factors,
      `sp${i}`,
      "1 + W/L",
      `1 + ${ratio}`,
      1 + ratio,
      ratioUnit
    );
    // BR 470 (BRE 2004) Appendix A A2(d) and A3(d), subgrade alone TO CONFIRM.
    const Rs = cohesive
      ? line(
          sub,
          `Rs${i}`,
          "cu × Nc × sc",
          `${input.cu} × ${Nc} × ${sc}`,
          input.cu * Nc! * sc!,
          "kPa"
        )
      : line(
          sub,
          `Rs${i}`,
          "0.5 × γ′s × W × Nγs × sγ",
          `0.5 × ${input.gammaSubgrade} × ${W} × ${Ns} × ${sg}`,
          0.5 * input.gammaSubgrade * W * Ns! * sg,
          "kPa"
        );
    // BR 470 (BRE 2004) Appendix A, subgrade load factors (2.0/1.5) TO CONFIRM.
    const qs = line(
      sub,
      `q${i}d,s`,
      "γq,s × qk",
      `${subFactor} × ${q}`,
      subFactor * q,
      "kPa"
    );
    const needs = line(
      sub,
      `q${i}d,s > Rs${i}`,
      "qd,s > Rs",
      `${qs} > ${Rs}`,
      qs > Rs,
      checkUnit
    );
    // BR 470 (BRE 2004) Appendix A A2(e) and A3(e), platform alone TO CONFIRM.
    const Rp = line(
      platform,
      `Rp${i}`,
      "0.5 × γp × W × Nγp × sγ",
      `0.5 × ${gammaP} × ${W} × ${Np} × ${sg}`,
      0.5 * gammaP * W * Np * sg,
      "kPa"
    );
    // BR 470 (BRE 2004) Appendix A, platform load factors (1.6/1.2) TO CONFIRM.
    const qp = line(
      platform,
      `q${i}d,p`,
      "γq,p × qk",
      `${platformFactor} × ${q}`,
      platformFactor * q,
      "kPa"
    );
    const adequate = line(
      platform,
      `Case ${i} material`,
      "qd,p < Rp",
      `${qp} < ${Rp}`,
      qp < Rp,
      checkUnit
    );
    return { ...c, sp, Rs, needs, Rp, qp, adequate };
  });
  // BR 470 (BRE 2004) Appendix A A2/A3(d) screening TO CONFIRM.
  if (!cases.some(c => c.needs))
    return refuse(
      "no-platform",
      "The subgrade check did not establish a required thickness. Running surface and site requirements still need review."
    );
  // BR 470 (BRE 2004) Appendix A A2/A3(e) TO CONFIRM. The original cohesive
  // comparison uses case 1. A different comparison needs the owner's decision.
  const stronger = cohesive
    ? line(
        platform,
        "Stronger material",
        "Rp1 > Rs1",
        `${cases[0].Rp} > ${cases[0].Rs}`,
        cases[0].Rp > cases[0].Rs,
        checkUnit
      )
    : line(
        platform,
        "Stronger material",
        "φ′p > φ′s",
        `${phiP} > ${input.phiSubgrade}`,
        phiP > input.phiSubgrade,
        checkUnit
      );
  if (!stronger || !cases.every(c => c.adequate))
    return refuse(
      "material",
      "The proposed platform material does not pass the bearing or strength comparison."
    );

  const basic = add("unreinforced", "Unreinforced thickness", clause + " (f)");
  function depth(
    step: CalculationStep,
    symbol: string,
    num: number,
    den: number
  ) {
    // BR 470 (BRE 2004) Appendix A A2/A3(f,g), punching depth TO CONFIRM.
    const ratio = line(
      step,
      symbol + "²",
      "max(0, numerator / denominator)",
      `max(0, ${num} / ${den})`,
      num > 0 ? num / den : 0,
      "m²"
    );
    return line(step, symbol, "√(D²)", `√(${ratio})`, Math.sqrt(ratio), "m");
  }
  const depths = cases.map(({ i, qp, Rs, sp }) => {
    // BR 470 (BRE 2004) Appendix A A2/A3(f), numerator and denominator TO CONFIRM.
    const num = line(
      basic,
      `Numerator ${i}`,
      "W × (qd,p − Rs)",
      `${W} × (${qp} − ${Rs})`,
      W * (qp - Rs),
      "kN/m"
    );
    const den = line(
      basic,
      `Denominator ${i}`,
      "γp × Kp·tanδ × sp",
      `${gammaP} × ${K} × ${sp}`,
      gammaP * K * sp,
      "kN/m³"
    );
    return { den, d: depth(basic, `Du${i}`, num, den) };
  });
  // BR 470 (BRE 2004) Appendix A, min vs max for minimum thickness TO CONFIRM.
  const minimum = line(
    basic,
    "Dmin",
    "min(0.5 × W, 0.3)",
    `min(0.5 × ${W}, 0.3)`,
    Math.min(0.5 * W, 0.3),
    "m"
  );
  const unreinforced = line(
    basic,
    "Du",
    "max(Du1, Du2, Dmin)",
    `max(${depths[0].d}, ${depths[1].d}, ${minimum})`,
    Math.max(depths[0].d, depths[1].d, minimum),
    "m"
  );
  // BR 470 (BRE 2004) Appendix A, 25 mm rounding convention TO CONFIRM.
  function roundUp(step: CalculationStep, name: string, d: number) {
    return line(
      step,
      name,
      "ceil(D × 1000 / 25) × 25",
      `ceil(${d} × 1000 / 25) × 25`,
      Math.ceil((d * 1000) / 25) * 25,
      "mm"
    );
  }
  const baseline = roundUp(basic, "Du rounded", unreinforced);
  let reinforced: number | undefined;
  if (input.useReinforcement) {
    const reinf = add(
      "reinforced",
      "Reinforcement contribution",
      clause + " (g)"
    );
    const { Tult } = input;
    // BR 470 (BRE 2004) Appendix A A2/A3(g), tensile factor and contribution TO CONFIRM.
    const Td = line(reinf, "Td", "Tult / 2", `${Tult} / 2`, Tult! / 2, "kN/m");
    const contribution = line(
      reinf,
      "ΔR",
      "2 × Td / W",
      `2 × ${Td} / ${W}`,
      (2 * Td) / W,
      "kPa"
    );
    const dR = cases.map(({ i, qp, Rs }) => {
      // BR 470 (BRE 2004) Appendix A A2/A3(g), reinforced numerator TO CONFIRM.
      const num = line(
        reinf,
        `Reinforced numerator ${i}`,
        "W × (qd,p − Rs − ΔR)",
        `${W} × (${qp} − ${Rs} − ${contribution})`,
        W * (qp - Rs - contribution),
        "kN/m"
      );
      return depth(reinf, `Dr${i}`, num, depths[i - 1].den);
    });
    // BR 470 (BRE 2004) Appendix A A2/A3(g), conditional cover rule TO CONFIRM.
    const raw = line(
      reinf,
      "Dr",
      "max(Dr1, Dr2)",
      `max(${dR[0]}, ${dR[1]})`,
      Math.max(...dR),
      "m"
    );
    const start = line(
      reinf,
      "Dstart",
      "if 0 < Dr < 0.3 then 0.3 else Dr",
      `if 0 < ${raw} < 0.3 then 0.3 else ${raw}`,
      raw > 0 && raw < 0.3 ? 0.3 : raw,
      "m"
    );
    const reduced = add(
      "search",
      "Resistance ignoring reinforcement",
      clause + " (g)"
    );
    // BR 470 (BRE 2004) Appendix A, reduced load factors (1.25/1.05) TO CONFIRM.
    const checkLoads = cases.map(({ i, q, reducedFactor: f }) =>
      line(reduced, `q${i}d,r`, "γq,r × qk", `${f} × ${q}`, f * q, "kPa")
    );
    const sufficient = (d: number, label: string) => {
      // BR 470 (BRE 2004) Appendix A A2/A3(g) TO CONFIRM. Retain the order
      // of multiplication in the original search to preserve round-off.
      return cases
        .map(({ i, Rs, sp }) => {
          const r = line(
            reduced,
            `${label} · R${i}`,
            "Rs + (D² / W) × γp × Kp·tanδ × sp",
            `${Rs} + (${d}² / ${W}) × ${gammaP} × ${K} × ${sp}`,
            Rs + ((d * d) / W) * gammaP * K * sp,
            "kPa"
          );
          const q = checkLoads[i - 1];
          return line(
            reduced,
            `${label} · case ${i}`,
            "qd,r ≤ R",
            `${q} ≤ ${r}`,
            q <= r,
            checkUnit
          );
        })
        .every(Boolean);
    };
    // BR 470 (BRE 2004) Appendix A, search increment and upper limit TO CONFIRM.
    let d = start,
      attempt = 1;
    while (d < 3 && !sufficient(d, "Trial " + attempt)) {
      attempt++;
      d = line(
        reduced,
        "Trial " + attempt + " · D",
        "D + 0.01",
        `${d} + 0.01`,
        d + 0.01,
        "m"
      );
    }
    if (d >= 3)
      return refuse(
        "search",
        "The reinforcement check has reached the calculation limit."
      );
    // BR 470 (BRE 2004) Appendix A A2/A3(g), minimum thickness TO CONFIRM.
    reinforced = line(
      reduced,
      "Dreinforced",
      "max(Dtrial, Dmin)",
      `max(${d}, ${minimum})`,
      Math.max(d, minimum),
      "m"
    );
    const rounded = roundUp(reduced, "Dreinforced rounded", reinforced);
    if (rounded > baseline)
      return refuse(
        "search",
        "The reinforcement check would increase the rounded thickness. The case needs individual review."
      );
    // Software consistency guard, not a new design equation. The inherited
    // 10 mm walk can jump across a 25 mm boundary, breaking monotonicity.
    // Refuse an ambiguous tick rather than substitute a different thickness.
    if (attempt > 1) {
      const previous = line(
        reduced,
        "Earlier rounding boundary",
        "(Drounded − 25) / 1000",
        `(${rounded} − 25) / 1000`,
        (rounded - 25) / 1000,
        "m"
      );
      const valid = line(
        reduced,
        "Within search",
        "Dprevious ≥ max(Dstart, Dmin)",
        `${previous} ≥ max(${start}, ${minimum})`,
        previous >= Math.max(start, minimum),
        checkUnit
      );
      if (valid && sufficient(previous, "Earlier boundary"))
        return refuse(
          "search",
          "The search step changes the rounded result. The reinforcement case needs individual review."
        );
    }
    warnings.push(
      "Verify the reinforcement product, tensile data and installation requirements for the proposed configuration."
    );
  }
  const last = add("result", "Governing thickness and rounding");
  const mm = roundUp(last, "D", reinforced ?? unreinforced);
  if (mm <= 0 || mm >= LIMITS.exclusiveThicknessMm)
    return refuse(
      "scope",
      "The calculated thickness lies outside the supported range."
    );
  // Unit conversion only. BR 470 (BRE 2004) rounding reference TO CONFIRM.
  const metres = line(
    last,
    "D in metres",
    "Dmm / 1000",
    `${mm} / 1000`,
    mm / 1000,
    "m"
  );
  return {
    status: warnings.length ? "warning" : "pass",
    engineVersion: ENGINE_VERSION,
    platformRequired: true,
    platformMaterialAdequate: true,
    unreinforcedThickness: unreinforced,
    unreinforcedThicknessMm: baseline,
    ...(reinforced === undefined ? {} : { reinforcedThickness: reinforced }),
    designThickness: metres,
    designThicknessMm: mm,
    steps,
    warnings,
    summary: `Preliminary ${input.useReinforcement ? "reinforced" : "unreinforced"} platform thickness of ${mm} mm on ${input.subgradeType} ground.`,
  };
}
