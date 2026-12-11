/**
 * Compares the Android edition's input adapter (PR #14, mobile/src/model.ts)
 * with the shared design screen over a grid of inputs.
 *
 * The Android code is not on this branch, so its path is an argument:
 *
 *   git worktree add ../pr14 origin/codex/android-paid-app
 *   npx tsx scripts/android-parity.ts ../pr14/mobile/src/model.ts
 *
 * Exits non-zero if the two ever give different thicknesses for inputs both
 * accept. Cases where one accepts and the other refuses are listed, because
 * whether they should agree is an engineering decision, not a software one.
 */
import path from "node:path";
import { screenDesign } from "../shared/design-screening";

const modelPath = process.argv[2];
if (!modelPath) {
  console.error("Usage: npx tsx scripts/android-parity.ts <path to mobile/src/model.ts>");
  process.exit(2);
}
const { runCalculation, defaults } = (await import(path.resolve(modelPath))) as typeof import("./android-parity.types");
type Form = import("./android-parity.types").Form;

type Row = { form: Form; mobile: string; screen: string; detail: string };
const disagreements: Record<string, Row[]> = {};
let total = 0, bothAccept = 0, bothRefuse = 0, thicknessMismatch = 0;

function toRaw(f: Form): unknown {
  const n = (s: string) => (s.trim() === "" ? undefined : Number(s));
  const common = {
    phiPlatform: n(f.phiPlatform), gammaPlatform: n(f.gammaPlatform), W: n(f.W), L1: n(f.L1), L2: n(f.L2),
    q1k: n(f.q1k), q2k: n(f.q2k), useReinforcement: f.useReinforcement,
    ...(f.useReinforcement ? { Tult: n(f.Tult) } : {}),
  };
  return f.subgradeType === "cohesive"
    ? { ...common, subgradeType: "cohesive", cu: n(f.cu) }
    : { ...common, subgradeType: "granular", phiSubgrade: n(f.phiSubgrade), gammaSubgrade: n(f.gammaSubgrade), waterTableNear: f.waterTableNear };
}

function compare(form: Form) {
  total++;
  let mobile: "accept" | "shows-fail" | "rejects"; let mThk = NaN; let mDetail = "";
  try {
    const c = runCalculation(form);
    mobile = c.result.status === "pass" ? "accept" : "shows-fail";
    mThk = c.result.designThicknessMm; mDetail = c.result.summary;
  } catch (e) { mobile = "rejects"; mDetail = (e as Error).message; }
  const s = screenDesign(toRaw(form));
  const screen = s.inScope ? "accept" : "refuse";
  const mobileOk = mobile === "accept";
  if (mobileOk && s.inScope) {
    bothAccept++;
    if (mThk !== s.result.designThicknessMm) thicknessMismatch++;
    return;
  }
  if (!mobileOk && !s.inScope) { bothRefuse++; return; }
  const codes = s.inScope ? "" : s.reasons.map(r => r.code).join(",");
  const key = mobileOk ? `MOBILE SHOWS PASS, screen refuses [${codes}]` : `mobile ${mobile}, screen accepts`;
  (disagreements[key] ??= []).push({ form, mobile, screen, detail: mobileOk ? `mobile ${mThk} mm` : mDetail });
}

const S = (v: number) => String(v);
for (const subgradeType of ["cohesive", "granular"] as const)
for (const cu of [19.9, 20, 30, 40, 60, 80, 80.1])
for (const phiSubgrade of [24.9, 25, 30, 35, 45, 45.1])
for (const phiPlatform of [34.9, 35, 37.5, 40, 45, 45.1])
for (const gammaPlatform of [0.9, 18, 20, 30.1])
for (const W of [0.5, 0.7, 1.0])
for (const L1 of [0.4, 2.0, 3.6])
for (const q of [[50, 60], [140, 190], [200, 300], [400, 600], [1000, 1000]])
for (const useReinforcement of [false, true])
for (const Tult of ["", "30", "200"])
for (const waterTableNear of [false, true]) {
  if (subgradeType === "cohesive" && (phiSubgrade !== 30 || waterTableNear)) continue;
  if (subgradeType === "granular" && cu !== 40) continue;
  if (!useReinforcement && Tult !== "30") continue;
  compare({ ...defaults, subgradeType, cu: S(cu), phiSubgrade: S(phiSubgrade), phiPlatform: S(phiPlatform),
    gammaPlatform: S(gammaPlatform), W: S(W), L1: S(L1), L2: S(Math.min(L1, 3.1)), q1k: S(q[0]), q2k: S(q[1]),
    useReinforcement, Tult, waterTableNear });
}
// gammaSubgrade edges
for (const g of ["0.9", "1", "10", "30", "30.1"]) compare({ ...defaults, subgradeType: "granular", gammaSubgrade: g });
// text edge cases the phone keyboard can produce
for (const W of ["", " ", "0", "-1", "NaN", "Infinity", "1e-3", "0x1", "1,5", "0.7 "]) compare({ ...defaults, W });

console.log(JSON.stringify({ total, bothAccept, bothRefuse, thicknessMismatch }));
for (const [k, rows] of Object.entries(disagreements)) {
  console.log(`\n${k}: ${rows.length}`);
  for (const r of rows.slice(0, 3)) {
    const f = r.form;
    console.log("  ", JSON.stringify({ t: f.subgradeType, cu: f.cu, phiS: f.phiSubgrade, gS: f.gammaSubgrade, phiP: f.phiPlatform, gP: f.gammaPlatform, W: f.W, L1: f.L1, L2: f.L2, q1: f.q1k, q2: f.q2k, re: f.useReinforcement, T: f.Tult, wt: f.waterTableNear }), "→", r.detail.slice(0, 110));
  }
}
if (thicknessMismatch > 0) process.exit(1);
