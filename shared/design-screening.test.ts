import { describe, expect, it } from "vitest";
import { calculateDesign } from "../client/src/lib/bre470-calc";
import { SCREENING_LIMITS, SCREENING_MAX_THICKNESS_MM, screenDesign } from "./design-screening";

const cohesive = {
  subgradeType: "cohesive" as const,
  cu: 40,
  phiPlatform: 40,
  gammaPlatform: 20,
  W: 0.7,
  L1: 3.6,
  L2: 3.1,
  q1k: 140,
  q2k: 190,
  useReinforcement: false,
};

const granular = {
  subgradeType: "granular" as const,
  phiSubgrade: 32,
  gammaSubgrade: 18,
  phiPlatform: 40,
  gammaPlatform: 20,
  W: 0.7,
  L1: 3.6,
  L2: 3.1,
  q1k: 140,
  q2k: 190,
  waterTableNear: false,
  useReinforcement: false,
};

const codes = (raw: unknown) => {
  const o = screenDesign(raw);
  return o.inScope ? [] : o.reasons.map(r => r.code);
};

describe("in-scope designs", () => {
  it("returns exactly what the engine computes", () => {
    const o = screenDesign(cohesive);
    expect(o.inScope).toBe(true);
    if (!o.inScope) return;
    expect(o.result).toEqual(calculateDesign(cohesive));
    expect(o.reasons).toEqual([]);
  });

  it("accepts a granular design with the water table not near the surface", () => {
    expect(screenDesign(granular).inScope).toBe(true);
  });

  it("accepts a subgrade strong enough to need no platform", () => {
    const o = screenDesign({ ...cohesive, cu: 80, q1k: 50, q2k: 60 });
    expect(o.inScope).toBe(true);
    if (!o.inScope) return;
    expect(o.result.platformRequired).toBe(false);
    expect(o.result.designThicknessMm).toBe(0);
  });

  it("drops keys it does not recognise rather than storing them", () => {
    const o = screenDesign({ ...cohesive, designThicknessMm: 100, status: "pass", isAdmin: true });
    expect(o.inScope).toBe(true);
    if (!o.inScope) return;
    expect(Object.keys(o.inputs).sort()).toEqual(Object.keys(cohesive).sort());
  });
});

describe("input limits", () => {
  const cases: Array<[string, Record<string, unknown>, keyof typeof SCREENING_LIMITS]> = [
    ["phiPlatform", cohesive, "phiPlatform"],
    ["gammaPlatform", cohesive, "gammaPlatform"],
    ["cu", cohesive, "cu"],
    ["phiSubgrade", granular, "phiSubgrade"],
    ["gammaSubgrade", granular, "gammaSubgrade"],
  ];

  for (const [field, base, key] of cases) {
    const { min, max } = SCREENING_LIMITS[key] as { min: number; max: number };

    it(`${field}: refuses just outside ${min}–${max}`, () => {
      expect(codes({ ...base, [field]: min - 0.01 })).toContain("invalid_inputs");
      expect(codes({ ...base, [field]: max + 0.01 })).toContain("invalid_inputs");
    });

    it(`${field}: does not refuse the limits themselves as invalid`, () => {
      expect(codes({ ...base, [field]: min })).not.toContain("invalid_inputs");
      expect(codes({ ...base, [field]: max })).not.toContain("invalid_inputs");
    });
  }

  it("refuses a subgrade φ′ below the table instead of clamping it", () => {
    // The engine alone treats 15° as 25°, overstating bearing capacity about fourfold.
    const clamped = calculateDesign({ ...granular, phiSubgrade: 15 });
    const atTableEnd = calculateDesign({ ...granular, phiSubgrade: 25 });
    expect(clamped.designThicknessMm).toBe(atTableEnd.designThicknessMm);
    expect(codes({ ...granular, phiSubgrade: 15 })).toEqual(["invalid_inputs"]);
  });
});

describe("malformed inputs", () => {
  const bad: Array<[string, unknown]> = [
    ["null", null],
    ["a string", "cohesive"],
    ["an array", [1, 2, 3]],
    ["an empty object", {}],
    ["an unknown subgrade type", { ...cohesive, subgradeType: "peat" }],
    ["a missing field", { subgradeType: "cohesive", cu: 40 }],
    ["a numeric string", { ...cohesive, q1k: "140" }],
    ["NaN", { ...cohesive, cu: Number.NaN }],
    ["Infinity", { ...cohesive, L1: Number.POSITIVE_INFINITY }],
    ["a negative load", { ...cohesive, q1k: -140 }],
    ["a zero track width", { ...cohesive, W: 0 }],
    ["a non-boolean reinforcement flag", { ...cohesive, useReinforcement: "yes" }],
    ["a granular design with no water table statement", { ...granular, waterTableNear: undefined }],
  ];

  for (const [label, raw] of bad) {
    it(`refuses ${label} without throwing`, () => {
      const o = screenDesign(raw);
      expect(o.inScope).toBe(false);
      if (o.inScope) return;
      expect(o.reasons.length).toBeGreaterThan(0);
      expect(o.reasons.every(r => r.code === "invalid_inputs")).toBe(true);
    });
  }

  it("refuses a track wider than the loaded length", () => {
    expect(codes({ ...cohesive, W: 4 })).toContain("invalid_inputs");
  });

  it("refuses reinforcement with no strength given", () => {
    expect(codes({ ...cohesive, useReinforcement: true })).toContain("invalid_inputs");
    expect(screenDesign({ ...cohesive, useReinforcement: true, Tult: 30 }).inScope).toBe(true);
  });
});

describe("engine output that must not be relied on", () => {
  const inadequateCohesive = { ...cohesive, phiPlatform: 35, q1k: 200, q2k: 300 };
  const inadequateGranular = { ...granular, phiSubgrade: 30, phiPlatform: 35, q1k: 200, q2k: 300 };

  it("the engine alone reports pass when its own material check fails", () => {
    for (const inputs of [inadequateCohesive, inadequateGranular]) {
      const raw = calculateDesign(inputs);
      expect(raw.platformMaterialAdequate).toBe(false);
      expect(raw.status).toBe("pass");
      expect(raw.designThicknessMm).toBeGreaterThan(0);
    }
  });

  it("refuses inadequate platform material on a cohesive subgrade", () => {
    expect(codes(inadequateCohesive)).toEqual(["platform_material_inadequate"]);
  });

  it("refuses inadequate platform material on a granular subgrade", () => {
    expect(codes(inadequateGranular)).toEqual(["platform_material_inadequate"]);
  });

  it("states the resistances and loadings that decided it", () => {
    const o = screenDesign(inadequateCohesive);
    if (o.inScope) throw new Error("expected refusal");
    expect(o.reasons[0].message).toMatch(/313\.2 kPa/);
    expect(o.reasons[0].message).toMatch(/360 kPa/);
  });

  it("refuses a platform material no stronger than the subgrade", () => {
    expect(codes({ ...granular, phiSubgrade: 42, phiPlatform: 40, q1k: 900, q2k: 900 })).toContain(
      "engine_reports_fail"
    );
  });

  it(`refuses a thickness of ${SCREENING_MAX_THICKNESS_MM} mm or more`, () => {
    const heavy = { ...cohesive, phiPlatform: 45, W: 1, L1: 5, L2: 5, q1k: 1500, q2k: 1500 };
    const raw = calculateDesign(heavy);
    expect(raw.status).toBe("pass");
    expect(raw.platformMaterialAdequate).toBe(true);
    expect(raw.designThicknessMm).toBeGreaterThanOrEqual(SCREENING_MAX_THICKNESS_MM);
    expect(codes(heavy)).toEqual(["thickness_at_or_above_limit"]);
  });
});

describe("high water table", () => {
  it("the engine alone gives the same answer with the switch on or off", () => {
    const off = calculateDesign({ ...granular, waterTableNear: false });
    const on = calculateDesign({ ...granular, waterTableNear: true });
    expect(on).toEqual(off);
  });

  it("refuses a granular design with the water table near the surface", () => {
    expect(codes({ ...granular, waterTableNear: true })).toEqual(["water_table_not_modelled"]);
  });

  it("refuses it even when the unit weight entered looks buoyant", () => {
    // How a high water table is to be treated is the designer's decision.
    expect(codes({ ...granular, waterTableNear: true, gammaSubgrade: 8.2 })).toEqual(["water_table_not_modelled"]);
  });
});

describe("a refusal never carries a thickness", () => {
  const refused: unknown[] = [
    { ...cohesive, phiPlatform: 35, q1k: 200, q2k: 300 },
    { ...granular, waterTableNear: true },
    { ...cohesive, cu: 10 },
    {},
  ];
  for (const raw of refused) {
    it(`for ${JSON.stringify(raw).slice(0, 60)}`, () => {
      const o = screenDesign(raw) as Record<string, unknown>;
      expect(o.inScope).toBe(false);
      expect(o).not.toHaveProperty("result");
      expect(o).not.toHaveProperty("inputs");
      expect(JSON.stringify(o)).not.toMatch(/designThickness/);
    });
  }
});

describe("sweep: nothing in scope contradicts the engine's own checks", () => {
  it("holds across a grid of cohesive and granular designs", () => {
    let inScope = 0;
    let refused = 0;
    for (const phiPlatform of [35, 37.5, 40, 42.5, 45]) {
      for (const W of [0.5, 0.7, 0.9, 1.2]) {
        for (const q of [60, 120, 200, 300, 450, 700]) {
          for (const useReinforcement of [false, true]) {
            const shared = { phiPlatform, gammaPlatform: 20, W, L1: 3.6, L2: 3.1, q1k: q, q2k: q * 1.3, useReinforcement, Tult: 40 };
            const designs = [
              ...[20, 30, 40, 60, 80].map(cu => ({ ...shared, subgradeType: "cohesive" as const, cu })),
              ...[25, 30, 35, 40].flatMap(phiSubgrade =>
                [false, true].map(waterTableNear => ({
                  ...shared,
                  subgradeType: "granular" as const,
                  phiSubgrade,
                  gammaSubgrade: 18,
                  waterTableNear,
                }))
              ),
            ];
            for (const d of designs) {
              const o = screenDesign(d);
              if (!o.inScope) {
                refused++;
                continue;
              }
              inScope++;
              expect(o.result.status).toBe("pass");
              expect(o.result.platformMaterialAdequate).toBe(true);
              expect(o.result.steps.some(s => s.status === "fail")).toBe(false);
              expect(o.result.designThicknessMm).toBeLessThan(SCREENING_MAX_THICKNESS_MM);
              expect(o.result.designThicknessMm % 25).toBe(0);
              expect("waterTableNear" in d && d.waterTableNear).toBeFalsy();
            }
          }
        }
      }
    }
    // Both outcomes must actually occur, or the sweep proves nothing.
    expect(inScope).toBeGreaterThan(500);
    expect(refused).toBeGreaterThan(500);
  });
});
