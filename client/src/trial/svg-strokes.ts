import type { Mark } from "@shared/platform-sheet";

// Adjacent unfilled lines in one ink can share a path per pen width.
// Each absolute M starts a new subpath. Keep text, dashed strokes,
// colour changes and filled shapes in their original paint order.
export function svgStrokes(marks: readonly Mark[]) {
  type Stroke = Extract<Mark, { kind: "path" }>;
  const out: Mark[] = [];
  const pens = new Map<number, Stroke>();
  let ink: string | undefined;
  for (const mark of marks) {
    if (
      mark.kind !== "path" ||
      mark.fill ||
      mark.dash ||
      !mark.d.startsWith("M")
    ) {
      pens.clear();
      out.push(mark);
      continue;
    }
    if (mark.stroke !== ink) {
      pens.clear();
      ink = mark.stroke;
    }
    const existing = pens.get(mark.width);
    if (existing) existing.d += " " + mark.d;
    else {
      const path = { ...mark };
      pens.set(mark.width, path);
      out.push(path);
    }
  }
  return out;
}
