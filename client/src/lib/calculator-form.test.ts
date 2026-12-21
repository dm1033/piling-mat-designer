import { it, expect } from "vitest";
import { emptyForm, selectGeometry, readInputs } from "./calculator-form";
import { PILING_RIGS } from "@shared/rig-database";

it("never preloads plant pressure or material properties", () => {
  const initial = readInputs(emptyForm);
  for (const value of [
    initial.q1k,
    initial.q2k,
    initial.gammaPlatform,
    initial.phiPlatform,
    initial.slopePercent,
  ])
    expect(Number.isNaN(value)).toBe(true);
  expect(initial.unusualLoading).toBeUndefined();
  for (const rig of PILING_RIGS) {
    const values = {
      ...emptyForm,
      q1k: "140",
      q2k: "190",
      ...selectGeometry(rig.id),
    };
    expect(values.q1k).toBe("");
    expect(values.q2k).toBe("");
    expect(readInputs(values)).toMatchObject({
      W: rig.W,
      L1: rig.L1,
      L2: rig.L2,
    });
  }
});
it("does not turn blanks, units or malformed decimals into numbers", () => {
  for (const q1k of ["", "  ", "1 kPa", "99.4.2", "1e5", "NaN", "Infinity"])
    expect(Number.isNaN(readInputs({ ...emptyForm, q1k }).q1k)).toBe(true);
  expect(readInputs({ ...emptyForm, slopePercent: "0" }).slopePercent).toBe(0);
});
