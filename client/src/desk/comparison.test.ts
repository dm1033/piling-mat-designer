import { describe, expect, it } from "vitest";
import { calculateDesign } from "@shared/bre470-calc";
import { example } from "../trial/brief";
import { PRELIMINARY } from "@shared/review";
import {
  caseIndex,
  cases,
  compare,
  emptyCase,
  exportCase,
  observed,
  quantities,
  readCase,
} from "./comparison";

// Exercise data transport and difference reporting only. The software's own
// regression data is intentionally looped back and is NOT an independent
// reference, a method test or a replacement for the four skipped examples.
function loopback(i: number) {
  const c = emptyCase(i);
  c.preparedBy = "Local software test";
  c.source = "Loopback only";
  c.revision = "TEST";
  const raw = example(
    c.form.subgradeType === "granular",
    c.form.useReinforcement,
    true
  );
  const result = calculateDesign(raw);
  if (result.status === "refuse") throw Error(result.reason);
  for (const [k, v] of Object.entries(raw)) {
    if (k === "subgradeType" || k === "useReinforcement") continue;
    Object.assign(c.form, {
      [k]: typeof v === "boolean" ? (v ? "yes" : "no") : String(v),
    });
  }
  for (const k of quantities) c.expected[k] = String(observed(result, k));
  return c;
}
describe("Worked comparison file handling only", () => {
  for (let i = 0; i < cases.length; i++) {
    it(
      "keeps case " + i + " independent and recomputes any saved comparison",
      () => {
        const e = loopback(i);
        const copy = JSON.parse(exportCase(e));
        expect(copy.notice).toBe(PRELIMINARY);
        copy.comparison = { fake: true };
        const input = readCase(JSON.stringify(copy));
        expect(caseIndex(input)).toBe(i);
        expect(input).toEqual(e);
        expect(compare(input).rows.every(r => r.difference === 0)).toBe(true);
        [input.expected.Rs1, input.expected.Rs2] = [
          input.expected.Rs2,
          input.expected.Rs1,
        ];
        const changed = compare(input);
        expect(
          changed.rows.filter(r => r.difference !== 0).map(r => r.key)
        ).toEqual(["Rs1", "Rs2"]);
        expect(changed.rows[0].difference).toBe(-changed.rows[1].difference);
      }
    );
  }
  it("requires the original numerical entries and source references", () => {
    const e = loopback(0);
    for (const bad of ["", "  ", "Infinity", "-1", "0x123", "2,00"]) {
      expect(() =>
        compare({ ...e, expected: { ...e.expected, final: bad } })
      ).toThrow();
    }
    for (const field of ["source", "preparedBy", "revision"])
      expect(() => compare({ ...e, [field]: " " })).toThrow();
    expect(() =>
      readCase(
        JSON.stringify({ ...JSON.parse(exportCase(e)), notice: "ISSUED" })
      )
    ).toThrow();
    expect(() => readCase("x".repeat(32769))).toThrow();
    expect(() => readCase("{}")).toThrow();
  });
  it("never presents a difference for a refused scope", () => {
    const e = loopback(3);
    e.form.waterTableNear = "yes";
    expect(compare(e).rows).toEqual([]);
    expect(JSON.parse(exportCase(e)).comparison.refusal).toMatch(/water table/);
    e.form.Tult = "";
    expect(() => exportCase(e)).toThrow();
  });
});
