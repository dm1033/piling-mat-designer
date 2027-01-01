import type { DesignInputs } from "./bre470-calc";

// Shared vector instructions for browser SVG and the issued PDF. Coordinates
// are paper space only. There is no information about the track centres or
// site perimeter in an effective bearing area. Never infer either here.
export const sheetWidth = 800;
export const sheetHeight = 414;
export type View = "section" | "case1" | "case2";
export type Mark =
  | {
      kind: "path";
      d: string;
      stroke: string;
      width: number;
      fill?: string;
      dash?: number[];
    }
  | {
      kind: "text";
      x: number;
      y: number;
      value: string;
      ink: string;
      size: number;
      bold: boolean;
      align: "start" | "middle" | "end";
    };
export type DrawingInput = Pick<
  DesignInputs,
  "subgradeType" | "W" | "L1" | "L2" | "q1k" | "q2k" | "useReinforcement"
>;

export function dimension(n: number, unit: string) {
  if (!Number.isFinite(n) || n <= 0) return "Pending";
  return String(n) + " " + unit;
}
export function platformSheet(p: DrawingInput, view: View, thickness?: number) {
  const ink = "#102e46",
    rule = "#77909e",
    dim = "#00596b",
    accent = "#a84a0b",
    sand = "#f6ddb0",
    light = "#eaf1f4";
  const marks: Mark[] = [];
  const path = (
    d: string,
    stroke = ink,
    width = 1.5,
    fill?: string,
    dash?: number[]
  ) => marks.push({ kind: "path", d, stroke, width, fill, dash });
  const line = (
    x: number,
    y: number,
    x2: number,
    y2: number,
    c = ink,
    w = 1.5,
    dash?: number[]
  ) => path("M" + x + " " + y + "L" + x2 + " " + y2, c, w, undefined, dash);
  const text = (
    x: number,
    y: number,
    value: string,
    sz = 17,
    c = ink,
    align: "start" | "middle" | "end" = "start",
    bold = false
  ) => marks.push({ kind: "text", x, y, value, size: sz, ink: c, align, bold });
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    c = ink,
    weight = 1.5
  ) =>
    path(
      "M" + x + " " + y + "h" + w + "v" + h + "h-" + w + "Z",
      c,
      weight,
      fill
    );
  const tick = (x: number, y: number) =>
    line(x - 5, y + 5, x + 5, y - 5, dim, 2.3);
  function horizontal(
    x: number,
    b: number,
    y: number,
    at: number,
    label: string
  ) {
    line(x, at - 5, x, y - 7, dim, 1);
    line(b, at - 5, b, y - 7, dim, 1);
    line(x - 9, y, b + 9, y, dim, 1.3);
    tick(x, y);
    tick(b, y);
    text((x + b) / 2, y - 9, label, 18, dim, "middle", true);
  }
  function vertical(
    y: number,
    b: number,
    x: number,
    at: number,
    label: string
  ) {
    line(at + 5, y, x + 9, y, dim, 1);
    line(at + 5, b, x + 9, b, dim, 1);
    line(x, y - 10, x, b + 10, dim, 1.3);
    tick(x, y);
    tick(x, b);
    text(x + 13, (y + b) / 2 + 6, label, 17, dim, "start", true);
  }
  function force(x: number, y: number, end: number) {
    line(x, y, x, end, accent, 2.1);
    path("M" + (x - 4) + " " + (end - 10) + "l4 10 4 -10Z", accent, 1, accent);
  }
  const title =
    view === "section"
      ? "A–A   /   Transverse section"
      : "Plan   /   Load case " + (view === "case1" ? "1" : "2");
  text(19, 30, title, 20, ink, "start", true);
  text(780, 29, "NTS   /   DO NOT SCALE", 14, dim, "end", true);
  line(19, 46, 780, 46, rule, 1);
  if (view === "section") {
    const start = 48,
      end = 599,
      top = 208,
      base = 290;
    // Contact shoe in section. The tread detail is symbolic, never a plant drawing.
    const l = 194,
      r = 454;
    horizontal(l, r, 94, 178, "W = " + dimension(p.W, "m"));
    for (let x = l + 14; x < r; x += 29) force(x, 112, 158);
    path(
      "M194 207v-18l16 -8h49l9 -13h111l9 13h49l17 8v18Z",
      ink,
      2.3,
      "#d0dee6"
    );
    line(l, 194, r, 194, ink, 1.4);
    line(222, 181, 222, 193);
    line(426, 181, 426, 193);
    for (let x = 207; x < r - 15; x += 22) line(x, 195, x + 10, 207, rule, 1);
    line(324, 104, 324, 226, rule, 1, [12, 3, 2, 3]);
    path("M403 182L483 142H565", ink, 1.3);
    text(493, 132, "Track shoe", 16);
    // Granular platform hatch. All bounds are clipped to their own layer.
    box(start, top, end - start, base - top, sand, ink, 1.8);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 24; j++) {
        const x = start + 6 + j * 22 + (i % 2) * 8,
          y = top + 8 + i * 19 + ((i + j * 3) % 5);
        if ((i + j) % 3 === 0)
          path("M" + x + " " + y + "l6 -4 5 6 -8 2Z", "#935d23", 0.9);
        else if ((i + j) % 3 === 1)
          path("M" + x + " " + y + "l4 -2 3 5 -6 2Z", "#935d23", 0.95);
        else {
          line(x, y, x + 3, y + 1, "#965617", 1.7);
          line(x + 6, y - 4, x + 8, y - 5, "#935d23", 1.5);
        }
      }
    box(start, base, end - start, 61, light, rule, 1);
    for (let j = 0; j < 22; j++) {
      const x = start + 9 + j * 25;
      for (let i = 0; i < 2; i++) {
        const y = base + 13 + i * 25;
        if (p.subgradeType === "granular") {
          line(x, y, x + 2, y + 1, rule, 2.2);
          line(x + 5, y + 9, x + 10, y + 8, rule, 1.6);
          line(x + 8, y - 3, x + 12, y - 2, rule, 1.4);
        } else {
          line(x, y, x + 15, y, rule, 1);
          line(x + 5, y + 5, x + 10, y + 5, rule, 0.9);
          line(x + 12, y + 12, x + 17, y + 12, rule, 0.8);
        }
      }
    }
    line(start, top, end, top, ink, 3.2);
    line(start, base, end, base, ink, 2.2);
    if (p.useReinforcement) line(start, base, end, base, accent, 4.6, [13, 6]);
    for (const x of [start, end]) {
      const d =
        "M" + x + " " + (top - 6) + "v37l-6 6 12 8 -6 6v56l-6 6 12 8 -6 6v22";
      path(d, "#ffffff", 6);
      path(d, ink, 1.6);
    }
    box(179, 231, 287, 34, "#fff4dc", "#b77b34", 1);
    text(322, 254, "Working platform", 18, ink, "middle", true);
    box(191, 305, 263, 32, "#f7fafc", rule, 1);
    text(
      322,
      327,
      p.subgradeType === "cohesive" ? "Cohesive subgrade" : "Granular subgrade",
      17,
      ink,
      "middle",
      true
    );
    vertical(
      top,
      base,
      633,
      end,
      "D = " + (thickness ? dimension(thickness, "mm") : "pending")
    );
    if (p.useReinforcement) {
      path("M528 290L565 374H596", accent, 1.6);
      text(598, 380, "Reinforcement", 16, accent, "start", true);
    }
    text(48, 388, "Breaks indicate unknown platform extents.", 15, ink);
  } else {
    const one = view === "case1",
      value = one ? p.L1 : p.L2;
    const no = one ? "1" : "2",
      pressure = one ? p.q1k : p.q2k;
    const length =
      Number.isFinite(value) &&
      value > 0 &&
      Number.isFinite(Math.max(p.L1, p.L2)) &&
      Math.max(p.L1, p.L2) > 0
        ? Math.round(Math.max(100, (493 * value) / Math.max(p.L1, p.L2)))
        : 493;
    const width =
      Number.isFinite(p.W) && p.W > 0 && Number.isFinite(value) && value > 0
        ? Math.round(Math.max(39, Math.min(155, (length * p.W) / value)))
        : 99;
    const mid = 324,
      x = mid - length / 2,
      y = 221 - width / 2;
    horizontal(x, x + length, 97, y, "L" + no + " = " + dimension(value, "m"));
    box(x, y, length, width, "#e6f2f3", ink, 2.3);
    for (let step = 10; step < length + width; step += 12) {
      const a = Math.max(0, step - width),
        b = Math.min(length, step);
      line(x + a, y + step - a, x + b, y + step - b, "#6796a3", 1);
    }
    line(39, 221, 595, 221, ink, 1.25, [14, 4, 2, 4]);
    line(mid, 120, mid, 315, ink, 1.5, [14, 4, 2, 4]);
    for (const yp of [119, 319]) {
      path("M" + mid + " " + yp + "l12 -5v10Z", ink, 1, ink);
      text(mid - 10, yp + 5, "A", 17, ink, "end", true);
    }
    vertical(y, y + width, 625, x + length, "W = " + dimension(p.W, "m"));
    text(
      48,
      352,
      "Characteristic pressure  q" + no + "k = " + dimension(pressure, "kPa"),
      18,
      ink,
      "start",
      true
    );
    text(
      48,
      384,
      "One effective contact area. Track spacing and operating limits require a site plan.",
      15,
      ink
    );
  }
  return marks;
}
