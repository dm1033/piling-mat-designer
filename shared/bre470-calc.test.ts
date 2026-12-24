import { describe, expect, it } from "vitest";
import {
  calculateDesign,
  validateInputs,
  type DesignInputs,
  type DesignResult,
} from "./bre470-calc";
import { PILING_RIGS } from "./rig-database";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  caseFileName,
  caseIndex,
  caseName,
  cases as referenceCases,
  compare,
  readCase,
  quantities,
} from "../client/src/desk/comparison";

// Inputs come from d74a29d server/design-pack.test.ts (makeDesign and the
// granular PDF fixture). For the in-scope exercise we select a level site,
// routine loading and no high groundwater. These are software tests only.
// The PDF fixture's example thickness is NOT an engineering benchmark.
const common = {
  slopePercent: 0,
  unusualLoading: false,
  phiPlatform: 40,
  gammaPlatform: 20,
  useReinforcement: false,
};
const cohesive: DesignInputs = {
  ...common,
  subgradeType: "cohesive",
  cu: 40,
  W: 0.7,
  L1: 3.6,
  L2: 3.1,
  q1k: 140,
  q2k: 190,
};
const granular: DesignInputs = {
  ...common,
  subgradeType: "granular",
  phiSubgrade: 35,
  gammaSubgrade: 20,
  W: 0.8,
  L1: 4,
  L2: 3.5,
  q1k: 150,
  q2k: 200,
  waterTableNear: false,
};
const reinforced = { ...cohesive, useReinforcement: true, Tult: 30 };
function accepted(input: DesignInputs): DesignResult {
  const calculation = calculateDesign(input);
  if (calculation.status === "refuse") throw new Error(calculation.reason);
  return calculation;
}
describe("BR 470 (BRE 2004) · verified worked examples", () => {
  // TODO David Miller: supply the licensed example reference, complete inputs
  // including load cases, source values and independently verified results.
  // Only set this offline for David's independent, verified source records.
  // Neither a stored comparison nor our software regression data is evidence.
  const folder = process.env.BR470_REFERENCE_DIR?.trim();
  referenceCases.forEach((_, index) => {
    it.skipIf(!folder)(
      folder
        ? caseName(index)
        : "TODO David · " +
            caseName(index) +
            " · missing worked inputs, trace and final thickness",
      () => {
        const entry = readCase(
          readFileSync(join(folder!, caseFileName(index)), "utf8")
        );
        expect(caseIndex(entry)).toBe(index);
        const { result, rows } = compare(entry);
        expect(result.status).not.toBe("refuse");
        expect(rows).toHaveLength(quantities.length);
        // Report labels only. Do not print private or licensed input values in logs.
        expect(rows.filter(r => r.difference !== 0).map(r => r.key)).toEqual(
          []
        );
      }
    );
  });
});

describe("screen before returning a thickness", () => {
  it.each([
    ["cu below range", { ...cohesive, cu: 19.99 }, "cu"],
    ["cu above range", { ...cohesive, cu: 80.01 }, "cu"],
    ["unknown slope", { ...cohesive, slopePercent: undefined }, "slopePercent"],
    ["negative slope", { ...cohesive, slopePercent: -1 }, "slopePercent"],
    ["over 1 in 10", { ...granular, slopePercent: 10.01 }, "slopePercent"],
    [
      "unusual loading",
      { ...cohesive, unusualLoading: true },
      "unusualLoading",
    ],
    [
      "unknown operation",
      { ...cohesive, unusualLoading: null },
      "unusualLoading",
    ],
    ["water table", { ...granular, waterTableNear: true }, "waterTableNear"],
    [
      "unknown groundwater",
      { ...granular, waterTableNear: undefined },
      "waterTableNear",
    ],
    [
      "non-finite unit weight",
      { ...granular, gammaSubgrade: Infinity },
      "gammaSubgrade",
    ],
    ["angle outside table", { ...cohesive, phiPlatform: 34 }, "phiPlatform"],
    [
      "ground angle outside intake",
      { ...granular, phiSubgrade: 46 },
      "phiSubgrade",
    ],
    ["missing pressure", { ...granular, q1k: undefined }, "q1k"],
    ["not a number", { ...cohesive, q2k: NaN }, "q2k"],
    ["invalid length", { ...granular, L1: 0 }, "L1"],
    ["width exceeds length", { ...granular, W: granular.L2 + 1 }, "W"],
    [
      "missing tensile strength",
      { ...cohesive, useReinforcement: true },
      "Tult",
    ],
    ["invalid grade", { ...granular, subgradeType: "unknown" }, "subgradeType"],
  ])("refuses %s without a numeric result", (_name, input, field) => {
    const result = calculateDesign(input);
    expect(result).toMatchObject({ status: "refuse", field });
    expect(Object.keys(result).sort()).toEqual([
      "code",
      "field",
      "reason",
      "status",
    ]);
  });
  it("includes cu and slope boundaries in the input domain", () => {
    for (const cu of [20, 80])
      expect(validateInputs({ ...cohesive, cu, slopePercent: 10 })).toBeNull();
    expect(calculateDesign({ ...cohesive, slopePercent: 10 }).status).not.toBe(
      "refuse"
    );
  });
  it.each([undefined, null, {}, [], { ...cohesive, q1k: "140" }])(
    "rejects untyped external inputs",
    input => {
      expect(calculateDesign(input).status).toBe("refuse");
    }
  );
  it("rejects failed bearing checks, no-platform decisions and nonfinite arithmetic", () => {
    for (const base of [cohesive, granular]) {
      expect(calculateDesign({ ...base, q1k: base.q1k * 10 })).toMatchObject({
        status: "refuse",
        code: "material",
      });
      expect(
        calculateDesign({ ...base, q1k: base.q1k / 10, q2k: base.q2k / 10 })
      ).toMatchObject({ status: "refuse", code: "no-platform" });
    }
    expect(
      calculateDesign({ ...cohesive, q2k: Number.MAX_VALUE })
    ).toMatchObject({ status: "refuse", code: "numeric" });
  });
  it("refuses a rounding boundary skipped by the legacy 10 mm walk", () => {
    const scale = 165 / cohesive.q1k;
    expect(
      calculateDesign({
        ...reinforced,
        q1k: cohesive.q1k * scale,
        q2k: cohesive.q2k * scale,
      })
    ).toMatchObject({ status: "refuse", code: "search" });
  });
});
describe("trace and determinism", () => {
  it.each([
    cohesive,
    granular,
    reinforced,
    { ...granular, useReinforcement: true, Tult: reinforced.Tult },
  ])(
    "explains both load cases for $subgradeType, reinforcement $useReinforcement",
    base => {
      const input = Object.freeze({
        ...base,
        q1k: base.q1k * 1.5,
        q2k: base.q2k * 1.5,
      });
      const a = accepted(input);
      expect(accepted(input)).toEqual(a);
      expect(JSON.parse(JSON.stringify(a))).toEqual(a);
      expect(a.steps.at(-1)?.lines[0].value).toBe(a.designThicknessMm);
      for (const step of a.steps) {
        expect(step.reference).toContain("BR 470 (BRE 2004)");
        expect(step.reference).toContain("TO CONFIRM");
        for (const line of step.lines) {
          expect(
            [line.formula, line.substitution, line.symbol, line.unit].every(
              s => s.trim().length > 0
            )
          ).toBe(true);
          expect(line.substitution).not.toMatch(/NaN|Infinity|undefined/);
          expect(
            typeof line.value === "boolean" || Number.isFinite(line.value)
          ).toBe(true);
        }
      }
      if (input.useReinforcement) {
        const search = a.steps.find(s => s.id === "search")!;
        const trials = search.lines.filter(
          l => l.symbol.startsWith("Trial ") && l.symbol.endsWith("R1")
        );
        expect(trials.length).toBeGreaterThan(0);
        expect(
          search.lines.filter(
            l => l.symbol.startsWith("Trial ") && l.symbol.endsWith("R2")
          )
        ).toHaveLength(trials.length);
      }
    }
  );
  it("shows interpolation as a warning, with a substituted fraction", () => {
    // Between existing entries. This exercises arithmetic, not an assumed material.
    const result = accepted({
      ...cohesive,
      phiPlatform: (cohesive.phiPlatform + 45) / 2,
    });
    expect(result.status).toBe("warning");
    expect(
      result.steps
        .find(s => s.id === "factors")!
        .lines.filter(l => l.symbol.startsWith("t ("))
    ).toHaveLength(2);
  });
});
describe("properties across catalogue geometry and load sweeps", () => {
  for (const base of [cohesive, granular]) {
    it(
      base.subgradeType +
        " · thickness is monotone in each load and reinforcement never increases it",
      () => {
        let pairs = 0;
        for (const { W, L1, L2 } of [base, ...PILING_RIGS])
          for (const changing of ["both", "first", "second"]) {
            let lastBare = 0,
              lastReinforced = 0;
            for (let n = 1; n <= 72; n++) {
              const ratio = n / 24;
              const input = {
                ...base,
                W,
                L1,
                L2,
                q1k: base.q1k * (changing === "second" ? 1 : ratio),
                q2k: base.q2k * (changing === "first" ? 1 : ratio),
              };
              const bare = calculateDesign(input);
              const withGrid = calculateDesign({
                ...input,
                useReinforcement: true,
                Tult: reinforced.Tult,
              });
              if (bare.status !== "refuse") {
                if (bare.designThicknessMm < lastBare)
                  throw new Error(
                    "Unreinforced monotonicity lost at " + JSON.stringify(input)
                  );
                lastBare = bare.designThicknessMm;
              }
              if (withGrid.status === "refuse") continue;
              if (withGrid.designThicknessMm < lastReinforced)
                throw new Error(
                  "Reinforced monotonicity lost at " + JSON.stringify(input)
                );
              lastReinforced = withGrid.designThicknessMm;
              if (bare.status === "refuse") continue;
              if (withGrid.designThicknessMm > bare.designThicknessMm)
                throw new Error(
                  "Reinforcement increased the thickness at " +
                    JSON.stringify(input)
                );
              if (
                withGrid.designThicknessMm % 25 ||
                bare.designThicknessMm % 25
              )
                throw new Error("Unexpected rounding");
              pairs++;
            }
          }
        expect(pairs).toBeGreaterThan(1000);
      },
      15000
    );
  }
});
