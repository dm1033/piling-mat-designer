/**
 * Tests for the BRE470 calculation engine.
 *
 * WHAT THESE TESTS ESTABLISH, AND WHAT THEY DO NOT.
 *
 * They establish that the engine computes what its own stated formulae say,
 * that its results behave sensibly as inputs change, and that its output
 * does not change unnoticed.
 *
 * They do not establish that those formulae, factors and table values are
 * the ones in BR 470. Nothing in this file was checked against the
 * published document. That is what bre470-benchmarks.json is for: reference
 * calculations supplied and signed off by a competent engineer. Until that
 * file holds verified cases, the engine is unverified against BR 470, and
 * the last block of this file says so each time the suite runs.
 */
import { describe, expect, it } from "vitest";
import {
  calculateDesign,
  interpolateKpTanDelta,
  interpolateNGamma,
  KP_TAN_DELTA_TABLE,
  N_GAMMA_TABLE,
  type CohesiveInputs,
  type DesignInputs,
  type GranularInputs,
} from "./bre470-calc";
import benchmarks from "./bre470-benchmarks.json";

// ─── An independent statement of the engine's documented method ───────────
//
// Written from the formulae the engine prints in its calculation steps, with
// a different structure (one loop over the two load cases) so that a slip in
// one branch of the engine, such as a case-1 factor used for case 2, shows
// up as a disagreement.

const NC = 5.14;
const LOAD_FACTORS = {
  subgradeAlone: [2.0, 1.5],
  withPlatform: [1.6, 1.2],
  ignoringReinforcement: [1.25, 1.05],
} as const;

interface Reference {
  platformRequired: boolean;
  materialAdequate: boolean;
  platformStronger: boolean;
  unreinforced: number;
  reinforced?: number;
  designMm: number;
}

function reference(inp: DesignInputs): Reference {
  const lengths = [inp.L1, inp.L2];
  const loads = [inp.q1k, inp.q2k];
  const nGammaP = interpolateNGamma(inp.phiPlatform);
  const kp = interpolateKpTanDelta(inp.phiPlatform);

  const subgrade = lengths.map(L =>
    inp.subgradeType === "cohesive"
      ? inp.cu * NC * (1 + 0.2 * (inp.W / L))
      : 0.5 * inp.gammaSubgrade * inp.W * interpolateNGamma(inp.phiSubgrade) * (1 - 0.3 * (inp.W / L))
  );
  const platform = lengths.map(L => 0.5 * inp.gammaPlatform * inp.W * nGammaP * (1 - 0.3 * (inp.W / L)));
  const punching = lengths.map(L => inp.gammaPlatform * kp * (1 + inp.W / L));

  const platformRequired = loads.some((q, i) => LOAD_FACTORS.subgradeAlone[i] * q > subgrade[i]);
  const materialAdequate = loads.every((q, i) => LOAD_FACTORS.withPlatform[i] * q < platform[i]);
  const platformStronger =
    inp.subgradeType === "cohesive" ? platform[0] > subgrade[0] : inp.phiPlatform > inp.phiSubgrade;

  const minimum = Math.min(0.5 * inp.W, 0.3);
  const thicknessFor = (factors: readonly number[], relief = 0) =>
    Math.max(
      ...loads.map((q, i) => {
        const excess = inp.W * (factors[i] * q - subgrade[i] - relief);
        return excess > 0 ? Math.sqrt(excess / punching[i]) : 0;
      })
    );

  const unreinforced = Math.max(thicknessFor(LOAD_FACTORS.withPlatform), minimum);
  let design = unreinforced;
  let reinforced: number | undefined;

  if (inp.useReinforcement && inp.Tult && inp.Tult > 0) {
    const relief = (2 * (inp.Tult / 2)) / inp.W;
    let d = thicknessFor(LOAD_FACTORS.withPlatform, relief);
    if (d > 0 && d < 0.3) d = 0.3;
    const resists = (depth: number) =>
      loads.every(
        (q, i) => LOAD_FACTORS.ignoringReinforcement[i] * q <= subgrade[i] + ((depth * depth) / inp.W) * punching[i]
      );
    while (d < 3.0 && !resists(d)) d += 0.01;
    reinforced = Math.max(d, minimum);
    design = reinforced;
  }

  return {
    platformRequired,
    materialAdequate,
    platformStronger,
    unreinforced,
    reinforced,
    designMm: Math.ceil((design * 1000) / 25) * 25,
  };
}

// ─── Input grids ──────────────────────────────────────────────────────────

const geometry = [
  { W: 0.5, L1: 3.0, L2: 2.6 },
  { W: 0.7, L1: 3.6, L2: 3.1 },
  { W: 0.9, L1: 5.2, L2: 4.4 },
  { W: 1.0, L1: 6.5, L2: 5.5 },
];
const loadings = [
  { q1k: 60, q2k: 80 },
  { q1k: 140, q2k: 190 },
  { q1k: 200, q2k: 300 },
  { q1k: 320, q2k: 420 },
];
const platforms = [35, 37.5, 40, 42.5, 45].map(phiPlatform => ({ phiPlatform, gammaPlatform: 20 }));
const reinforcements = [
  { useReinforcement: false },
  { useReinforcement: true, Tult: 20 },
  { useReinforcement: true, Tult: 80 },
];

function cohesiveGrid(): CohesiveInputs[] {
  const out: CohesiveInputs[] = [];
  for (const cu of [20, 30, 40, 60, 80])
    for (const g of geometry)
      for (const q of loadings)
        for (const p of platforms)
          for (const r of reinforcements) out.push({ subgradeType: "cohesive", cu, ...g, ...q, ...p, ...r });
  return out;
}

function granularGrid(): GranularInputs[] {
  const out: GranularInputs[] = [];
  for (const phiSubgrade of [25, 28, 30, 32.5, 35])
    for (const gammaSubgrade of [9, 18])
      for (const g of geometry)
        for (const q of loadings)
          for (const p of platforms)
            for (const r of reinforcements)
              out.push({ subgradeType: "granular", phiSubgrade, gammaSubgrade, waterTableNear: false, ...g, ...q, ...p, ...r });
  return out;
}

const grid: DesignInputs[] = [...cohesiveGrid(), ...granularGrid()];
/** Designs that reach a thickness: a platform is needed and is stronger than the subgrade. */
const reachesThickness = (inp: DesignInputs) => {
  const ref = reference(inp);
  return ref.platformRequired && ref.platformStronger;
};

// ─── Lookup tables ────────────────────────────────────────────────────────

describe("lookup tables", () => {
  it("return the tabulated value at each tabulated angle", () => {
    for (const [phi, value] of Object.entries(N_GAMMA_TABLE)) expect(interpolateNGamma(Number(phi))).toBe(value);
    for (const [phi, value] of Object.entries(KP_TAN_DELTA_TABLE)) expect(interpolateKpTanDelta(Number(phi))).toBe(value);
  });

  it("N_gamma values match the classical closed form 2(Nq+1)tan(phi) at the tabulated angles", () => {
    // Identifies where the table came from. It does not confirm these are the
    // values BR 470 tabulates.
    for (const [phi, value] of Object.entries(N_GAMMA_TABLE)) {
      const r = (Number(phi) * Math.PI) / 180;
      const nq = Math.exp(Math.PI * Math.tan(r)) * Math.tan(Math.PI / 4 + r / 2) ** 2;
      expect(Math.abs(2 * (nq + 1) * Math.tan(r) - value) / value).toBeLessThan(0.005);
    }
  });

  it("interpolate linearly between tabulated angles", () => {
    expect(interpolateNGamma(37.5)).toBeCloseTo((48.0 + 109.0) / 2, 10);
    expect(interpolateKpTanDelta(42.5)).toBeCloseTo((5.5 + 10.0) / 2, 10);
  });

  it("increase with angle", () => {
    for (let phi = 25; phi < 50; phi += 0.5) expect(interpolateNGamma(phi + 0.5)).toBeGreaterThan(interpolateNGamma(phi));
    for (let phi = 35; phi < 45; phi += 0.5)
      expect(interpolateKpTanDelta(phi + 0.5)).toBeGreaterThan(interpolateKpTanDelta(phi));
  });
});

// ─── Engine against its own stated formulae ───────────────────────────────

describe("the engine computes what its stated formulae say", () => {
  it(`agrees with an independent statement of the method across ${grid.length} designs`, () => {
    let compared = 0;
    for (const inp of grid) {
      const ref = reference(inp);
      const got = calculateDesign(inp);
      const label = JSON.stringify(inp);

      expect(got.platformRequired, label).toBe(ref.platformRequired);
      if (!ref.platformRequired) {
        expect(got.designThicknessMm, label).toBe(0);
        continue;
      }
      if (!ref.platformStronger) {
        expect(got.status, label).toBe("fail");
        expect(got.designThicknessMm, label).toBe(0);
        continue;
      }
      compared++;
      expect(got.platformMaterialAdequate, label).toBe(ref.materialAdequate);
      expect(got.unreinforcedThickness, label).toBeCloseTo(ref.unreinforced, 9);
      if (ref.reinforced === undefined) expect(got.reinforcedThickness, label).toBeUndefined();
      else expect(got.reinforcedThickness, label).toBeCloseTo(ref.reinforced, 9);
      expect(got.designThicknessMm, label).toBe(ref.designMm);
    }
    expect(compared).toBeGreaterThan(1000);
  });
});

// ─── Behaviour as inputs change ───────────────────────────────────────────

describe("results move the right way as inputs change", () => {
  const thickness = (inp: DesignInputs) => calculateDesign(inp).designThicknessMm;
  const usable = grid.filter(reachesThickness);

  it("a heavier rig never needs a thinner platform", () => {
    for (const inp of usable) {
      const heavier = { ...inp, q1k: inp.q1k * 1.25, q2k: inp.q2k * 1.25 };
      if (!reachesThickness(heavier)) continue;
      expect(thickness(heavier), JSON.stringify(inp)).toBeGreaterThanOrEqual(thickness(inp));
    }
  });

  it("stronger ground never needs a thicker platform", () => {
    for (const inp of usable) {
      const stronger: DesignInputs =
        inp.subgradeType === "cohesive"
          ? { ...inp, cu: Math.min(inp.cu + 10, 80) }
          : { ...inp, gammaSubgrade: inp.gammaSubgrade + 2 };
      if (!reachesThickness(stronger)) continue;
      expect(thickness(stronger), JSON.stringify(inp)).toBeLessThanOrEqual(thickness(inp));
    }
  });

  it("a stronger platform material never needs a thicker platform", () => {
    for (const inp of usable) {
      if (inp.phiPlatform >= 45) continue;
      const better = { ...inp, phiPlatform: inp.phiPlatform + 2.5 };
      if (!reachesThickness(better)) continue;
      expect(thickness(better), JSON.stringify(inp)).toBeLessThanOrEqual(thickness(inp));
    }
  });

  it("reinforcement never increases the thickness", () => {
    for (const inp of usable) {
      if (!inp.useReinforcement) continue;
      const without = { ...inp, useReinforcement: false, Tult: undefined };
      expect(thickness(inp), JSON.stringify(inp)).toBeLessThanOrEqual(thickness(without));
    }
  });

  it("stronger reinforcement never increases the thickness by more than one 25 mm rounding step", () => {
    // It ought never to increase it at all. It can, by one step, because of
    // the search described under known defects below.
    for (const inp of usable) {
      if (!inp.useReinforcement || !inp.Tult) continue;
      expect(thickness({ ...inp, Tult: inp.Tult * 2 }), JSON.stringify(inp)).toBeLessThanOrEqual(thickness(inp) + 25);
    }
  });
});

describe("the reported thickness", () => {
  const results = grid.filter(reachesThickness).map(inp => ({ inp, res: calculateDesign(inp) }));

  it("is a multiple of 25 mm, rounded up and never by 25 mm or more", () => {
    for (const { inp, res } of results) {
      const calculated = (res.reinforcedThickness ?? res.unreinforcedThickness) * 1000;
      expect(res.designThicknessMm % 25, JSON.stringify(inp)).toBe(0);
      expect(res.designThicknessMm, JSON.stringify(inp)).toBeGreaterThanOrEqual(calculated - 1e-6);
      expect(res.designThicknessMm - calculated, JSON.stringify(inp)).toBeLessThan(25 + 1e-6);
    }
  });

  it("is never below the engine's minimum of the lesser of 0.5W and 300 mm", () => {
    for (const { inp, res } of results) {
      expect(res.designThicknessMm, JSON.stringify(inp)).toBeGreaterThanOrEqual(Math.min(0.5 * inp.W, 0.3) * 1000 - 1e-6);
    }
  });

  it("with reinforcement still resists the reduced loading when the reinforcement is ignored", () => {
    for (const { inp, res } of results) {
      if (res.reinforcedThickness === undefined || res.reinforcedThickness >= 3) continue;
      const d = res.reinforcedThickness;
      const kp = interpolateKpTanDelta(inp.phiPlatform);
      [inp.L1, inp.L2].forEach((L, i) => {
        const subgrade =
          inp.subgradeType === "cohesive"
            ? inp.cu * NC * (1 + 0.2 * (inp.W / L))
            : 0.5 * inp.gammaSubgrade * inp.W * interpolateNGamma(inp.phiSubgrade) * (1 - 0.3 * (inp.W / L));
        const resistance = subgrade + ((d * d) / inp.W) * inp.gammaPlatform * kp * (1 + inp.W / L);
        const loading = LOAD_FACTORS.ignoringReinforcement[i] * [inp.q1k, inp.q2k][i];
        expect(resistance + 1e-9, JSON.stringify(inp)).toBeGreaterThanOrEqual(loading);
      });
    }
  });
});

describe("validity limits the engine enforces itself", () => {
  const base: CohesiveInputs = {
    subgradeType: "cohesive", cu: 40, phiPlatform: 40, gammaPlatform: 20,
    W: 0.7, L1: 3.6, L2: 3.1, q1k: 140, q2k: 190, useReinforcement: false,
  };

  it("fails a cohesive subgrade outside 20 to 80 kPa", () => {
    for (const cu of [0, 10, 19.9, 80.1, 150]) {
      const res = calculateDesign({ ...base, cu });
      expect(res.status).toBe("fail");
      expect(res.designThicknessMm).toBe(0);
    }
  });

  it("fails a platform material no stronger than a granular subgrade", () => {
    const res = calculateDesign({
      subgradeType: "granular", phiSubgrade: 40, gammaSubgrade: 18, waterTableNear: false,
      phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 900, q2k: 900, useReinforcement: false,
    });
    expect(res.status).toBe("fail");
  });
});

// ─── Known defects ────────────────────────────────────────────────────────
//
// Each test below states what the engine ought to do and is marked as
// expected to fail, because the engine does not do it. The suite stays green
// while the defect exists and turns red the moment it is fixed, so the marker
// has to be removed deliberately. The shared screen (shared/design-screening.ts)
// refuses all of these cases in the meantime.

describe("known defects (expected to fail until the engine is corrected)", () => {
  const inadequate: CohesiveInputs = {
    subgradeType: "cohesive", cu: 40, phiPlatform: 35, gammaPlatform: 20,
    W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false,
  };
  const granular: GranularInputs = {
    subgradeType: "granular", phiSubgrade: 32, gammaSubgrade: 18, waterTableNear: false,
    phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 140, q2k: 190, useReinforcement: false,
  };

  it.fails("does not report pass when its own platform-material check fails (cohesive)", () => {
    const res = calculateDesign(inadequate);
    expect(res.platformMaterialAdequate).toBe(false);
    expect(res.status).not.toBe("pass");
  });

  it.fails("does not report pass when its own platform-material check fails (granular)", () => {
    const res = calculateDesign({ ...granular, phiSubgrade: 30, phiPlatform: 35, q1k: 200, q2k: 300 });
    expect(res.platformMaterialAdequate).toBe(false);
    expect(res.status).not.toBe("pass");
  });

  it.fails("gives a different answer when the water table is near the surface", () => {
    const dry = calculateDesign({ ...granular, waterTableNear: false });
    const wet = calculateDesign({ ...granular, waterTableNear: true });
    expect(wet.designThicknessMm).not.toBe(dry.designThicknessMm);
  });

  it.fails("does not treat a subgrade angle below the table as the lowest tabulated angle", () => {
    const below = calculateDesign({ ...granular, phiSubgrade: 15 });
    const atTableEnd = calculateDesign({ ...granular, phiSubgrade: 25 });
    expect(below.designThicknessMm).not.toBe(atTableEnd.designThicknessMm);
  });

  it.fails("does not give a thicker platform for stronger reinforcement", () => {
    // Not unsafe: it errs thick. The thickness needed with the reinforcement
    // ignored is 0.441 m here, so 450 mm either way. The engine finds it by
    // stepping up 10 mm at a time from a start that depends on the
    // reinforcement. From 0.3 m it lands on 0.45, which floating-point
    // accumulation makes 0.4500000000000001, and rounding up to 25 mm turns
    // that into 475. A direct solution would give the same answer for both.
    const base: CohesiveInputs = {
      subgradeType: "cohesive", cu: 20, phiPlatform: 45, gammaPlatform: 20,
      W: 0.5, L1: 3, L2: 2.6, q1k: 140, q2k: 190, useReinforcement: true, Tult: 20,
    };
    const weaker = calculateDesign(base).designThicknessMm;
    const stronger = calculateDesign({ ...base, Tult: 40 }).designThicknessMm;
    expect(stronger).toBeLessThanOrEqual(weaker);
  });

  it.fails("does not report pass for a thickness beyond the 3 m limit of its own check", () => {
    // The check that the platform still works with the reinforcement ignored
    // only runs while the thickness is under 3 m. Here the thickness starts at
    // 7.5 m, the check never runs, and the result is still reported as a pass.
    const res = calculateDesign({
      subgradeType: "cohesive", cu: 20, phiPlatform: 35, gammaPlatform: 16,
      W: 1.0, L1: 5, L2: 5, q1k: 2400, q2k: 2400, useReinforcement: true, Tult: 400,
    });
    expect(res.reinforcedThickness).toBeGreaterThanOrEqual(3);
    expect(res.status).not.toBe("pass");
  });
});

// ─── Benchmarks against BR 470 ────────────────────────────────────────────

interface Benchmark {
  id: string;
  source: string;
  verifiedBy: string;
  verifiedOn: string;
  inputs: DesignInputs;
  expected: { designThicknessMm: number; platformRequired?: boolean };
}

describe("benchmarks against BR 470", () => {
  const cases = (benchmarks as { cases: Benchmark[] }).cases;

  for (const c of cases) {
    it(`${c.id} (${c.source}; verified by ${c.verifiedBy}, ${c.verifiedOn})`, () => {
      expect(c.verifiedBy.trim(), "a benchmark must name who verified it").not.toBe("");
      expect(c.source.trim(), "a benchmark must cite its source").not.toBe("");
      const res = calculateDesign(c.inputs);
      expect(res.designThicknessMm).toBe(c.expected.designThicknessMm);
      if (c.expected.platformRequired !== undefined) expect(res.platformRequired).toBe(c.expected.platformRequired);
    });
  }

  if (cases.length === 0) {
    it.todo(
      "NO VERIFIED BENCHMARKS: the engine has not been checked against BR 470. " +
        "Add reference calculations to bre470-benchmarks.json, each citing its source and the engineer who verified it."
    );
  }
});
