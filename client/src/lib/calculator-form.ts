import type { SubgradeType } from "@shared/bre470-calc";
import { getRigById } from "@shared/rig-database";

export const emptyForm = {
  subgradeType: "cohesive" as SubgradeType,
  cu: "",
  phiSubgrade: "",
  gammaSubgrade: "",
  waterTableNear: "",
  phiPlatform: "",
  gammaPlatform: "",
  useReinforcement: false,
  Tult: "",
  slopePercent: "",
  unusualLoading: "",
  rigId: "",
  W: "",
  L1: "",
  L2: "",
  q1k: "",
  q2k: "",
};
export type CalculatorForm = typeof emptyForm;
export type NumericKey = Exclude<
  keyof CalculatorForm,
  | "subgradeType"
  | "waterTableNear"
  | "useReinforcement"
  | "rigId"
  | "unusualLoading"
>;
export type UpdateForm = (fields: Partial<CalculatorForm>) => void;

export function selectGeometry(rigId: string) {
  const rig = getRigById(rigId);
  // A change of plant always invalidates both previously entered pressures.
  return {
    rigId,
    W: rig ? String(rig.W) : "",
    L1: rig ? String(rig.L1) : "",
    L2: rig ? String(rig.L2) : "",
    q1k: "",
    q2k: "",
  };
}

const numeric = (text: string) =>
  text.trim() && /^-?(?:\d+\.?\d*|\.\d+)$/.test(text.trim())
    ? Number(text)
    : NaN;
const answer = (text: string) =>
  text === "yes" ? true : text === "no" ? false : undefined;
export function readInputs(form: CalculatorForm) {
  const {
    W,
    L1,
    L2,
    q1k,
    q2k,
    slopePercent,
    phiPlatform,
    gammaPlatform,
    cu,
    phiSubgrade,
    gammaSubgrade,
    Tult,
  } = form;
  const common = {
    slopePercent: numeric(slopePercent),
    unusualLoading: answer(form.unusualLoading),
    phiPlatform: numeric(phiPlatform),
    gammaPlatform: numeric(gammaPlatform),
    W: numeric(W),
    L1: numeric(L1),
    L2: numeric(L2),
    q1k: numeric(q1k),
    q2k: numeric(q2k),
    useReinforcement: form.useReinforcement,
    ...(form.useReinforcement ? { Tult: numeric(Tult) } : {}),
  };
  return form.subgradeType === "cohesive"
    ? { ...common, subgradeType: form.subgradeType, cu: numeric(cu) }
    : {
        ...common,
        subgradeType: form.subgradeType,
        phiSubgrade: numeric(phiSubgrade),
        gammaSubgrade: numeric(gammaSubgrade),
        waterTableNear: answer(form.waterTableNear),
      };
}

// Only a deliberate sign-in or checkout can create a short-lived copy in
// this tab. No identity, project details, email or evidence is saved here.
const storageKey = "bre470-inputs-v1";
export function rememberInputs(form: CalculatorForm) {
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ form, expires: Date.now() + 30 * 60_000 })
    );
    return true;
  } catch {
    return false;
  }
}
export function forgetInputs() {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    /* Storage disabled. */
  }
}
export function savedInputs(): CalculatorForm | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    if (
      data?.expires > Date.now() &&
      data?.form &&
      Object.keys(emptyForm).every(
        k => typeof data.form[k] === typeof emptyForm[k as keyof CalculatorForm]
      ) &&
      ["cohesive", "granular"].includes(data.form.subgradeType)
    )
      return data.form;
  } catch {
    /* Storage disabled or no longer compatible. */
  }
  forgetInputs();
  return null;
}
