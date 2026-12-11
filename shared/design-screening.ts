/**
 * Automated design screening.
 *
 * One place that decides whether a set of inputs is inside the scope this
 * software will put a thickness against. The server, the on-screen
 * calculator, the main-site page and the Android edition must all agree
 * with it, so that no surface shows a result another would refuse.
 *
 * This is a software screen. It is not an engineering check, and passing it
 * says nothing about whether the calculation engine is correct. The engine
 * (client/src/lib/bre470-calc.ts) is deliberately left untouched so that it
 * can be verified against BR 470 on its own; this module only refuses to
 * act on engine output that should not be relied on.
 *
 * The input limits come from the BRE470 engineering assurance review and
 * match Android PR #14. They still need the designer's approval.
 */
import { z } from "zod";
import {
  calculateDesign,
  type CalculationStep,
  type DesignInputs,
  type DesignResult,
} from "../client/src/lib/bre470-calc";

export type ScreeningCode =
  | "invalid_inputs"
  | "water_table_not_modelled"
  | "engine_reports_fail"
  | "platform_material_inadequate"
  | "calculation_step_failed"
  | "thickness_not_finite"
  | "thickness_at_or_above_limit"
  | "zero_thickness_but_platform_required";

export interface ScreeningReason {
  code: ScreeningCode;
  message: string;
}

export type ScreeningOutcome =
  | { inScope: true; inputs: DesignInputs; result: DesignResult; reasons: [] }
  /**
   * Out of scope. No result is carried, on purpose: a caller that is never
   * handed a thickness cannot display one.
   */
  | { inScope: false; reasons: ScreeningReason[] };

/** Thickness at or above which the screen refuses, in millimetres. */
export const SCREENING_MAX_THICKNESS_MM = 3000;

/** Shown wherever a design is refused. Wording fixed by the assurance review. */
export const OUT_OF_SCOPE_MESSAGE =
  "Outside automated design intake scope; specialist engineering assessment required.";

export const SCREENING_LIMITS = {
  phiPlatform: { min: 35, max: 45 },
  gammaPlatform: { min: 1, max: 30 },
  cu: { min: 20, max: 80 },
  phiSubgrade: { min: 25, max: 45 },
  gammaSubgrade: { min: 1, max: 30 },
  positiveMin: 0.01,
} as const;

const L = SCREENING_LIMITS;

const num = (label: string) =>
  z.number({ error: `${label} is required and must be a number` }).finite(`${label} must be a finite number`);

const positive = (label: string) => num(label).min(L.positiveMin, `${label} must be greater than zero`);

const between = (label: string, r: { min: number; max: number }, unit: string) =>
  num(label)
    .min(r.min, `${label} must be between ${r.min} and ${r.max}${unit}`)
    .max(r.max, `${label} must be between ${r.min} and ${r.max}${unit}`);

const common = {
  phiPlatform: between("Platform material φ′", L.phiPlatform, "°"),
  gammaPlatform: between("Platform unit weight", L.gammaPlatform, " kN/m³"),
  W: positive("Track width W"),
  L1: positive("Effective track length L1"),
  L2: positive("Effective track length L2"),
  q1k: positive("Case 1 loading q1k"),
  q2k: positive("Case 2 loading q2k"),
  useReinforcement: z.boolean({ error: "Reinforcement must be stated as used or not used" }),
  Tult: positive("Geosynthetic strength Tult").optional(),
};

const schema = z
  .discriminatedUnion(
    "subgradeType",
    [
      z.object({
        ...common,
        subgradeType: z.literal("cohesive"),
        cu: between("Undrained shear strength cu", L.cu, " kPa"),
      }),
      z.object({
        ...common,
        subgradeType: z.literal("granular"),
        phiSubgrade: between("Subgrade φ′", L.phiSubgrade, "°"),
        gammaSubgrade: between("Subgrade unit weight", L.gammaSubgrade, " kN/m³"),
        waterTableNear: z.boolean({ error: "Water table condition must be stated" }),
      }),
    ],
    { error: "Subgrade type must be cohesive or granular" }
  )
  .superRefine((v, ctx) => {
    if (v.W > v.L1 || v.W > v.L2) {
      ctx.addIssue({ code: "custom", message: "Track width exceeds effective loaded length" });
    }
    if (v.useReinforcement && v.Tult === undefined) {
      ctx.addIssue({ code: "custom", message: "Reinforcement strength required" });
    }
  });

function stepValue(step: CalculationStep | undefined, key: string): string | undefined {
  const v = step?.values?.[key];
  return v === undefined ? undefined : String(v);
}

/**
 * Screen raw, untrusted inputs and, when they are in scope, run the engine.
 * Never throws for bad input; every refusal comes back as a reason.
 */
export function screenDesign(raw: unknown): ScreeningOutcome {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const seen = new Set<string>();
    const reasons: ScreeningReason[] = [];
    for (const issue of parsed.error.issues) {
      if (seen.has(issue.message)) continue;
      seen.add(issue.message);
      reasons.push({ code: "invalid_inputs", message: issue.message });
    }
    return { inScope: false, reasons };
  }

  const inputs = parsed.data as DesignInputs;

  // The engine accepts waterTableNear and never reads it: the result is
  // identical with the switch on or off, while the calculator captions the
  // switch "Reduces effective stress". Until the designer decides how a high
  // water table is to be treated, refuse rather than return a thickness that
  // takes no account of it. No engine run, so nothing can leak through.
  if (inputs.subgradeType === "granular" && inputs.waterTableNear) {
    return {
      inScope: false,
      reasons: [
        {
          code: "water_table_not_modelled",
          message:
            "A water table near the surface reduces the bearing resistance of a granular subgrade. " +
            "This calculation does not adjust for it, so no thickness is given.",
        },
      ],
    };
  }

  const result = calculateDesign(inputs);
  const reasons: ScreeningReason[] = [];

  if (result.status !== "pass") {
    reasons.push({ code: "engine_reports_fail", message: result.summary || "The calculation did not pass." });
  }

  // The engine returns status "pass" whenever a positive thickness comes out,
  // including when its own check finds the platform material cannot carry the
  // load at any thickness. Treat the material check as decisive.
  if (!result.platformMaterialAdequate) {
    const check = result.steps.find(s => s.id === "platform_check");
    const r1 = stepValue(check, "Rd_platform (case 1)");
    const r2 = stepValue(check, "Rd_platform (case 2)");
    const q1 = stepValue(check, "q1d = 1.6 × q1k");
    const q2 = stepValue(check, "q2d = 1.2 × q2k");
    const figures =
      r1 && r2 && q1 && q2
        ? ` Bearing resistance of the material: ${r1} (case 1), ${r2} (case 2). Factored loading: ${q1}, ${q2}.`
        : "";
    reasons.push({
      code: "platform_material_inadequate",
      message:
        "The platform material cannot carry the factored track loading, whatever the thickness." +
        figures +
        " A stronger platform material or a different solution is needed.",
    });
  }

  const failedSteps = result.steps.filter(s => s.status === "fail");
  if (failedSteps.length > 0 && result.status === "pass") {
    reasons.push({
      code: "calculation_step_failed",
      message: `A calculation step failed: ${failedSteps.map(s => s.title).join("; ")}.`,
    });
  }

  const thicknesses = [
    result.designThickness,
    result.designThicknessMm,
    result.unreinforcedThickness,
    ...(result.reinforcedThickness === undefined ? [] : [result.reinforcedThickness]),
  ];
  if (!thicknesses.every(n => Number.isFinite(n) && n >= 0)) {
    reasons.push({ code: "thickness_not_finite", message: "The calculation did not produce a valid thickness." });
  } else {
    if (result.designThicknessMm >= SCREENING_MAX_THICKNESS_MM) {
      reasons.push({
        code: "thickness_at_or_above_limit",
        message: `The calculated thickness is ${SCREENING_MAX_THICKNESS_MM / 1000} m or more, which this tool will not screen.`,
      });
    }
    if (result.platformRequired && result.designThicknessMm <= 0) {
      reasons.push({
        code: "zero_thickness_but_platform_required",
        message: "A platform is required but the calculation returned no thickness.",
      });
    }
  }

  if (reasons.length > 0) return { inScope: false, reasons };
  return { inScope: true, inputs, result, reasons: [] };
}
