import { it, expect } from "vitest";
import { readInputs } from "@/lib/calculator-form";
import { calculateDesign } from "@shared/bre470-calc";
import { PRELIMINARY } from "@shared/review";
import { describeBrief } from "../trial/brief";
import { draftRecord, loadWork, saveWork, trainingBrief } from "./record";

it("accepts the actual mail and text format, keeps draft notes separate and never trusts a saved result", () => {
  const w = loadWork(describeBrief(trainingBrief));
  expect(w.brief).toEqual(trainingBrief);
  w.pack.evidence = "Inspection documents requested";
  w.notes = "Private test note";
  w.revision = "TEST";
  const exported = draftRecord(w);
  expect(exported).toContain(PRELIMINARY);
  expect(exported).toContain(w.pack.evidence);
  expect(exported).not.toContain(w.notes);
  const json = JSON.parse(saveWork(w));
  expect(json.status).toBe(PRELIMINARY);
  const restored = loadWork(
    JSON.stringify({
      ...json,
      result: { designThicknessMm: 1 },
      approved: true,
    })
  );
  expect(restored).toEqual(w);
  expect(calculateDesign(readInputs(restored.brief.form))).toEqual(
    calculateDesign(readInputs(trainingBrief.form))
  );
  expect(() =>
    loadWork(JSON.stringify({ ...json, status: "ISSUED" }))
  ).toThrow();
  expect(() => loadWork(JSON.stringify({ ...json, pack: {} }))).toThrow();
  expect(() =>
    loadWork(JSON.stringify({ ...json, engine: "unexpected" }))
  ).toThrow();
});
it("recalculates changed data and refuses out-of-scope inputs", () => {
  const fresh = {
    ...trainingBrief,
    form: { ...trainingBrief.form, unusualLoading: "yes" },
  };
  const file = loadWork(describeBrief(fresh));
  expect(calculateDesign(readInputs(file.brief.form)).status).toBe("refuse");
  expect(() =>
    loadWork(
      describeBrief(fresh).replace(
        "Unusual loading: yes",
        "Unusual loading: no"
      )
    )
  ).toThrow();
});
