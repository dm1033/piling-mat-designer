/** Shape of the Android adapter (PR #14) that scripts/android-parity.ts loads at run time. */
export type Form = {
  name: string;
  subgradeType: "cohesive" | "granular";
  cu: string;
  phiSubgrade: string;
  gammaSubgrade: string;
  phiPlatform: string;
  gammaPlatform: string;
  W: string;
  L1: string;
  L2: string;
  q1k: string;
  q2k: string;
  Tult: string;
  useReinforcement: boolean;
  waterTableNear: boolean;
};
export declare const defaults: Form;
export declare function runCalculation(form: Form): {
  inputs: unknown;
  result: { status: string; designThicknessMm: number; summary: string };
  calculatedAt: string;
};
