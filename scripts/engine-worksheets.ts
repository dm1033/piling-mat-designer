/**
 * Prints worked calculation sheets for a fixed set of cases, one line per
 * intermediate quantity, for an engineer to check by hand against BR 470.
 *
 *   npx tsx scripts/engine-worksheets.ts
 *
 * The figures come from running the engine and from an independent
 * restatement of its formulae. Agreement between the two shows the engine
 * does what it says. It does not show that what it says is BR 470.
 */
import { calculateDesign, interpolateKpTanDelta, interpolateNGamma, type DesignInputs } from "../client/src/lib/bre470-calc";

const f = (n: number, d = 1) => n.toFixed(d);

const cases: Array<{ id: string; covers: string; inputs: DesignInputs }> = [
  { id: "C1", covers: "Cohesive, unreinforced, firm clay, mid-range rig",
    inputs: { subgradeType: "cohesive", cu: 40, phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false } },
  { id: "C2", covers: "Cohesive, unreinforced, soft clay at the lower validity limit",
    inputs: { subgradeType: "cohesive", cu: 20, phiPlatform: 40, gammaPlatform: 20, W: 0.8, L1: 4.5, L2: 3.8, q1k: 220, q2k: 320, useReinforcement: false } },
  { id: "C3", covers: "Cohesive, reinforced",
    inputs: { subgradeType: "cohesive", cu: 30, phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: true, Tult: 40 } },
  { id: "C4", covers: "Cohesive, subgrade alone adequate (no platform required)",
    inputs: { subgradeType: "cohesive", cu: 80, phiPlatform: 40, gammaPlatform: 20, W: 0.9, L1: 5.2, L2: 4.4, q1k: 100, q2k: 130, useReinforcement: false } },
  { id: "C5", covers: "Cohesive, platform angle between tabulated values (interpolation)",
    inputs: { subgradeType: "cohesive", cu: 40, phiPlatform: 37.5, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 180, q2k: 250, useReinforcement: false } },
  { id: "C6", covers: "Cohesive, minimum thickness governs",
    inputs: { subgradeType: "cohesive", cu: 60, phiPlatform: 45, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 170, q2k: 225, useReinforcement: false } },
  { id: "G1", covers: "Granular, unreinforced, water table not near the surface",
    inputs: { subgradeType: "granular", phiSubgrade: 30, gammaSubgrade: 18, waterTableNear: false, phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false } },
  { id: "G2", covers: "Granular, reinforced",
    inputs: { subgradeType: "granular", phiSubgrade: 28, gammaSubgrade: 18, waterTableNear: false, phiPlatform: 45, gammaPlatform: 20, W: 0.8, L1: 4.5, L2: 3.8, q1k: 220, q2k: 320, useReinforcement: true, Tult: 60 } },
  { id: "G3", covers: "Granular, subgrade angle between tabulated values (interpolation)",
    inputs: { subgradeType: "granular", phiSubgrade: 32.5, gammaSubgrade: 18, waterTableNear: false, phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false } },
  { id: "X1", covers: "DEFECT CASE: platform material inadequate, engine reports pass",
    inputs: { subgradeType: "cohesive", cu: 40, phiPlatform: 35, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false } },
];

for (const c of cases) {
  const i = c.inputs;
  const res = calculateDesign(i);
  const lengths = [i.L1, i.L2];
  const loads = [i.q1k, i.q2k];
  const nGP = interpolateNGamma(i.phiPlatform);
  const kp = interpolateKpTanDelta(i.phiPlatform);
  const sub = lengths.map(L => i.subgradeType === "cohesive"
    ? i.cu * 5.14 * (1 + 0.2 * i.W / L)
    : 0.5 * i.gammaSubgrade * i.W * interpolateNGamma(i.phiSubgrade) * (1 - 0.3 * i.W / L));
  const plat = lengths.map(L => 0.5 * i.gammaPlatform * i.W * nGP * (1 - 0.3 * i.W / L));

  console.log(`### ${c.id}. ${c.covers}\n`);
  console.log("| Quantity | Case 1 | Case 2 | Checked against BR 470 |");
  console.log("|---|---|---|---|");
  const ground = i.subgradeType === "cohesive" ? `cu = ${i.cu} kPa` : `φ′s = ${i.phiSubgrade}°, γ′s = ${i.gammaSubgrade} kN/m³`;
  console.log(`| Subgrade | ${ground} | | |`);
  console.log(`| Platform | φ′p = ${i.phiPlatform}°, γp = ${i.gammaPlatform} kN/m³ | | |`);
  console.log(`| Track width W (m) | ${i.W} | ${i.W} | |`);
  console.log(`| Loaded length L (m) | ${i.L1} | ${i.L2} | |`);
  console.log(`| Characteristic loading q (kPa) | ${i.q1k} | ${i.q2k} | |`);
  if (i.subgradeType === "granular") console.log(`| Nγ subgrade (Table A1) | ${f(interpolateNGamma(i.phiSubgrade), 2)} | | ☐ |`);
  console.log(`| Nγ platform (Table A1) | ${f(nGP, 2)} | | ☐ |`);
  console.log(`| Kp·tanδ (Table A2) | ${f(kp, 2)} | | ☐ |`);
  if (i.subgradeType === "cohesive") console.log(`| sc = 1 + 0.2 W/L | ${f(1 + 0.2 * i.W / i.L1, 4)} | ${f(1 + 0.2 * i.W / i.L2, 4)} | ☐ |`);
  console.log(`| sγ = 1 − 0.3 W/L | ${f(1 - 0.3 * i.W / i.L1, 4)} | ${f(1 - 0.3 * i.W / i.L2, 4)} | ☐ |`);
  console.log(`| sp = 1 + W/L | ${f(1 + i.W / i.L1, 4)} | ${f(1 + i.W / i.L2, 4)} | ☐ |`);
  console.log(`| Subgrade resistance alone (kPa) | ${f(sub[0])} | ${f(sub[1])} | ☐ |`);
  console.log(`| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | ${f(2.0 * loads[0])} | ${f(1.5 * loads[1])} | ☐ |`);
  console.log(`| Platform required? | ${res.platformRequired ? "Yes" : "No"} | | ☐ |`);
  if (res.platformRequired) {
    console.log(`| Platform material resistance (kPa) | ${f(plat[0])} | ${f(plat[1])} | ☐ |`);
    console.log(`| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | ${f(1.6 * loads[0])} | ${f(1.2 * loads[1])} | ☐ |`);
    console.log(`| Platform material adequate? | ${res.platformMaterialAdequate ? "Yes" : "**No**"} | | ☐ |`);
    const D = lengths.map((L, k) => { const e = i.W * ([1.6, 1.2][k] * loads[k] - sub[k]); return e > 0 ? Math.sqrt(e / (i.gammaPlatform * kp * (1 + i.W / L))) : 0; });
    console.log(`| Unreinforced thickness D (m) | ${f(D[0], 3)} | ${f(D[1], 3)} | ☐ |`);
    console.log(`| Minimum thickness, lesser of 0.5W and 0.3 m (m) | ${f(Math.min(0.5 * i.W, 0.3), 3)} | | ☐ |`);
    console.log(`| Unreinforced thickness adopted (m) | ${f(res.unreinforcedThickness, 3)} | | ☐ |`);
    if (i.useReinforcement && i.Tult) {
      console.log(`| Tult (kN/m), Td = Tult/2 (kN/m) | ${i.Tult}, ${f(i.Tult / 2)} | | ☐ |`);
      console.log(`| Reinforcement relief 2Td/W (kPa) | ${f(i.Tult / i.W)} | | ☐ |`);
      console.log(`| Loading with reinforcement ignored: 1.25 q1k / 1.05 q2k (kPa) | ${f(1.25 * loads[0])} | ${f(1.05 * loads[1])} | ☐ |`);
      console.log(`| Reinforced thickness adopted (m) | ${f(res.reinforcedThickness ?? 0, 3)} | | ☐ |`);
    }
  }
  console.log(`| **Engine result** | **${res.status.toUpperCase()}, ${res.designThicknessMm} mm** | | ☐ |`);
  console.log("");
}
