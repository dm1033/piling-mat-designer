import { expect, it } from "vitest";
import { platformSheet, type Mark } from "@shared/platform-sheet";
import { svgStrokes } from "./svg-strokes";
import { example } from "./brief";

function pieces(marks: readonly Mark[]) {
  return marks
    .flatMap(m =>
      m.kind === "text"
        ? [JSON.stringify(m)]
        : m.d.split(/ (?=M)/).map(d => JSON.stringify({ ...m, d }))
    )
    .sort();
}
it("retains every path segment, stroke, label and dimension across sample views", () => {
  for (const granular of [false, true])
    for (const reinforced of [false, true])
      for (const setB of [false, true])
        for (const v of ["case1", "case2", "section"] as const)
          for (const thickness of [undefined, 300]) {
            const source = platformSheet(
              example(granular, reinforced, setB),
              v,
              thickness
            );
            const before = JSON.stringify(source);
            const compact = svgStrokes(source);
            expect(pieces(compact)).toEqual(pieces(source));
            expect(JSON.stringify(source)).toEqual(before);
            if (v === "section")
              expect(compact.length).toBeLessThan(source.length);
          }
});
it("keeps filled shapes, dashed lines and colour layers separate", () => {
  const line = {
    kind: "path",
    d: "M1 1L3 3",
    stroke: "black",
    width: 1,
  } as const;
  for (const divider of [
    { ...line, fill: "white" },
    { ...line, stroke: "red" },
    { ...line, dash: [3, 1] },
    { ...line, d: "m1 1l2 2" },
  ]) {
    const marks = [line, divider, line];
    expect(svgStrokes(marks)).toEqual(marks);
  }
});
