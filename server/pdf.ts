/** Rendering is private to the atomic issue operation. All subsequent reads use archived bytes. */
import {
  platformSheet,
  sheetWidth,
  sheetHeight,
  type View,
} from "../shared/platform-sheet";
import {
  packFields,
  inspectionStages,
  type PackKey,
  type PackRecord,
} from "../shared/project-pack";
import { readProjectPack } from "./review/project-record";
import {
  auditValue,
  type DesignResult,
  type DesignInputs,
} from "../shared/bre470-calc";
import { assertIssued, assertCurrentCalculation } from "./review/integrity";
import {
  GROUND_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
} from "@shared/review";
import PDFDocument from "pdfkit";
import type { Design } from "../drizzle/schema";
import { CERTIFICATE } from "./products";
import {
  generateRiskAssessment,
  riskRating,
  riskBand,
} from "@shared/risk-assessment";

// A4 in PDF points
const A4: [number, number] = [595.28, 841.89];
const MARGIN = 48;
const CONTENT_W = A4[0] - MARGIN * 2;

const INK = "#0B192C";
const GREY = "#555555";
const LIGHT = "#495b71";
const RULE = "#cccccc";
const ACCENT = "#b45309"; // construction amber, matches site branding

type Doc = PDFKit.PDFDocument;

function formatDateGB(d: Date | string | null | undefined): string {
  const date = d ? new Date(d) : new Date();
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });
}

/** Generate the full design pack as a Buffer. */
export async function generateDesignPackPdf(design: Design): Promise<Buffer> {
  assertIssued(design);
  assertCurrentCalculation(design);
  const inputs = design.calculationInputs as DesignInputs;
  const pack = readProjectPack(design.termsVersion, design.reviewNotes);
  const result = design.calculationResult as DesignResult;
  const issuedDate = formatDateGB(design.certificateIssuedAt);

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: MARGIN, bottom: MARGIN + 18, left: MARGIN, right: MARGIN },
    bufferPages: true,
  });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  coverPage(doc, design, issuedDate, !!pack);
  certificatePages(doc, design, inputs, result, issuedDate);
  calculationPages(doc, result);
  drawingPages(doc, design, inputs, result, issuedDate);
  if (pack) projectPages(doc, design, pack);
  else riskAssessmentPages(doc, design, inputs, result, issuedDate);
  notesPage(doc, !!pack);

  addFooters(doc, design, issuedDate);
  doc.end();
  return done;
}

// ─── Layout helpers ─────────────────────────────────────────────────────

function sectionHeading(doc: Doc, text: string) {
  ensureSpace(doc, 40);
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(INK)
    .text(text.toUpperCase(), { characterSpacing: 0.5 });
  doc.moveDown(0.2);
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + CONTENT_W, doc.y)
    .lineWidth(1.5)
    .strokeColor(INK)
    .stroke();
  doc.moveDown(0.6);
}

function subHeading(doc: Doc, text: string) {
  ensureSpace(doc, 30);
  doc.font("Helvetica-Bold").fontSize(10).fillColor(INK).text(text);
  doc.moveDown(0.3);
}

function ensureSpace(doc: Doc, needed: number) {
  if (doc.y + needed > A4[1] - MARGIN - 24) doc.addPage();
}

function detailTable(doc: Doc, rows: Array<[string, string]>) {
  const labelW = CONTENT_W * 0.45;
  doc.fontSize(9);
  for (const [label, value] of rows) {
    const h =
      Math.max(
        doc.font("Helvetica").heightOfString(label, { width: labelW - 8 }),
        doc
          .font("Helvetica-Bold")
          .heightOfString(value, { width: CONTENT_W - labelW - 8 })
      ) + 6;
    ensureSpace(doc, h + 2);
    const y = doc.y;
    doc
      .font("Helvetica")
      .fillColor(GREY)
      .text(label, MARGIN, y + 3, { width: labelW - 8 });
    doc
      .font("Helvetica-Bold")
      .fillColor(INK)
      .text(value, MARGIN + labelW, y + 3, { width: CONTENT_W - labelW - 8 });
    const yEnd = y + h;
    doc
      .moveTo(MARGIN, yEnd)
      .lineTo(MARGIN + CONTENT_W, yEnd)
      .lineWidth(0.5)
      .strokeColor(RULE)
      .stroke();
    doc.x = MARGIN;
    doc.y = yEnd + 2;
  }
  doc.moveDown(0.5);
}

function addFooters(doc: Doc, design: Design, issuedDate: string) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Zero the bottom margin while writing in the footer zone, otherwise
    // pdfkit auto-paginates and appends blank pages.
    const oldBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = A4[1] - MARGIN - 6;
    if (design.sandbox) {
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#9f2b20")
        .text("TEST ONLY — NOT FOR CONSTRUCTION", MARGIN, 22, {
          width: CONTENT_W,
          align: "right",
        });
    }
    doc.font("Helvetica").fontSize(7).fillColor(LIGHT);
    doc.text(
      `${design.certificateRef}  /  ${design.revision}  /  Issued ${issuedDate}`,
      MARGIN,
      y,
      { width: CONTENT_W * 0.82, lineBreak: false }
    );
    doc.text(
      `Page ${i - range.start + 1} of ${range.count}`,
      MARGIN + CONTENT_W / 2,
      y,
      { width: CONTENT_W / 2, align: "right", lineBreak: false }
    );
    doc.page.margins.bottom = oldBottom;
  }
}

/**
 * The PDF standard fonts are WinAnsi-encoded, so Greek letters and some
 * symbols used in the calculation steps render as garbage — transliterate.
 */
function sanitizePdfText(value: unknown): string {
  return String(value)
    .replace(/−/g, "-")
    .replace(/γ/g, "gamma")
    .replace(/δ/g, "delta")
    .replace(/φ/g, "phi")
    .replace(/Δ/g, "Delta")
    .replace(/·/g, ".")
    .replace(/×/g, "x")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/√/g, "sqrt")
    .replace(/°/g, " deg")
    .replace(/³/g, "^3")
    .replace(/²/g, "^2")
    .replace(/[′’]/g, "'");
}

// ─── 1. Cover ───────────────────────────────────────────────────────────

function coverPage(
  doc: Doc,
  design: Design,
  issuedDate: string,
  hasPack: boolean
) {
  doc.rect(0, 0, A4[0], 10).fill(ACCENT);
  doc.y = 140;
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor(ACCENT)
    .text("BRE470 PILING MAT DESIGNER", MARGIN, doc.y, {
      characterSpacing: 0.9,
    });
  doc.moveDown(0.8);
  doc
    .font("Helvetica-Bold")
    .fontSize(28)
    .fillColor(INK)
    .text("Working Platform\nIssued Design Pack");
  doc.moveDown(0.5);
  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor(GREY)
    .text(`Prepared with reference to ${CERTIFICATE.standard}`);
  doc.text(CERTIFICATE.standardTitle, { width: CONTENT_W * 0.8 });

  doc.y = 380;
  detailTable(doc, [
    ["Certificate Reference", design.certificateRef],
    ["Project", design.projectName || "—"],
    ["Site Location", design.siteLocation || "—"],
    ["Client", design.clientName || "—"],
    ["Date of Issue", issuedDate],
    ["Reviewer", design.reviewerName!],
    ["Revision", design.revision!],
    ["Issued by", CERTIFICATE.company],
  ]);

  doc.moveDown(1);
  subHeading(doc, "Contents of this pack");
  doc
    .font("Helvetica")
    .fontSize(9.5)
    .fillColor(INK)
    .list(
      [
        "Check certificate and review record",
        "Full calculation audit trail",
        "Drawings — platform cross-section and plan",
        ...(hasPack
          ? [
              "Risk assessment and method statement (RAMS)",
              "Inspection and test plan (ITP)",
            ]
          : ["Working platform risk assessment"]),
        "Notes, limitations and inspection requirements",
      ],
      { bulletRadius: 1.5, textIndent: 14 }
    );

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(GREY)
    .text(
      `This document is the issued design record. It supersedes any on-screen draft output from the design tool. ` +
        `Contact: ${CERTIFICATE.email} | ${CERTIFICATE.phone}`,
      MARGIN,
      Math.max(doc.y + 12, A4[1] - 130),
      { width: CONTENT_W }
    );
}

// ─── 2. Certificate ─────────────────────────────────────────────────────

function certificatePages(
  doc: Doc,
  design: Design,
  inputs: any,
  result: any,
  issuedDate: string
) {
  doc.addPage();
  sectionHeading(doc, "1. Working Platform Design Certificate");

  subHeading(doc, "1.1 Project details");
  detailTable(doc, [
    ["Project Name", design.projectName || "—"],
    ["Site Location", design.siteLocation || "—"],
    ["Client", design.clientName || "—"],
    ["Certificate Reference", design.certificateRef],
    ["Date of Issue", issuedDate],
  ]);

  subHeading(doc, "1.2 Subgrade conditions");
  detailTable(
    doc,
    inputs?.subgradeType === "cohesive"
      ? [
          ["Subgrade Type", "Cohesive (Clay / Silt)"],
          ["Undrained Shear Strength (cu)", `${inputs.cu} kPa`],
        ]
      : [
          ["Subgrade Type", "Granular (Sand / Gravel)"],
          ["Angle of Shearing Resistance (phi')", `${inputs?.phiSubgrade} deg`],
          [
            "Unit Weight of Subgrade (gamma')",
            `${inputs?.gammaSubgrade} kN/m3`,
          ],
          ["Water Table within Depth D", inputs?.waterTableNear ? "Yes" : "No"],
        ]
  );

  subHeading(doc, "1.3 Platform material");
  detailTable(doc, [
    ["Angle of Shearing Resistance (phi'p)", `${inputs?.phiPlatform} deg`],
    ["Unit Weight (gamma p)", `${inputs?.gammaPlatform} kN/m3`],
    ["Geosynthetic Reinforcement", inputs?.useReinforcement ? "Yes" : "No"],
    ...(inputs?.useReinforcement && inputs?.Tult
      ? ([["Ultimate Tensile Strength (Tult)", `${inputs.Tult} kN/m`]] as Array<
          [string, string]
        >)
      : []),
  ]);

  subHeading(doc, "1.4 Plant loading and site conditions");
  detailTable(doc, [
    ["Maximum slope", String(inputs.slopePercent) + "%"],
    ["Unusual loading", inputs.unusualLoading ? "Yes" : "No"],
    ["Track Width (W)", `${inputs?.W} m`],
    ["Effective length — case 1 (L1)", `${inputs?.L1} m`],
    ["Effective length — case 2 (L2)", `${inputs?.L2} m`],
    ["Track pressure — case 1 (q1k)", `${inputs?.q1k} kPa`],
    ["Track pressure — case 2 (q2k)", `${inputs?.q2k} kPa`],
  ]);

  detailTable(doc, [
    ["Geometry source", design.rigSource!],
    ["Supplier load reference", design.loadSource!],
  ]);
  ensureSpace(doc, 136);
  subHeading(doc, "1.5 Design result");
  ensureSpace(doc, 90);
  const boxY = doc.y;
  doc
    .rect(MARGIN, boxY, CONTENT_W, 70)
    .lineWidth(1.5)
    .strokeColor(INK)
    .stroke();
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(GREY)
    .text("REQUIRED PLATFORM THICKNESS", MARGIN, boxY + 12, {
      width: CONTENT_W,
      align: "center",
      characterSpacing: 1,
    });
  doc
    .font("Helvetica-Bold")
    .fontSize(26)
    .fillColor(INK)
    .text(`${result?.designThicknessMm || 0} mm`, MARGIN, boxY + 26, {
      width: CONTENT_W,
      align: "center",
    });
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(GREY)
    .text(
      `Design status: ${(result?.status || "—").toUpperCase()}${
        result?.reinforcedThickness !== undefined
          ? `  |  Unreinforced equivalent: ${result.unreinforcedThicknessMm} mm`
          : ""
      }`,
      MARGIN,
      boxY + 56,
      { width: CONTENT_W, align: "center" }
    );
  doc.x = MARGIN;
  doc.y = boxY + 82;
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(INK)
    .text("See Section 2 for the inputs, warnings and calculation steps.", {
      width: CONTENT_W,
    });
  doc.moveDown(1);

  // A typed name is a record of an authenticated decision, never an imitated signature.
  assertIssued(design);
  ensureSpace(doc, 220);
  subHeading(doc, "1.6 Design check certificate");
  detailTable(doc, [
    ["Design reference", design.certificateRef],
    ["Revision", design.revision!],
    ["Reviewed by", design.reviewerName!],
    ["Review date", formatDateGB(design.reviewedAt)],
    ["Issue date", issuedDate],
  ]);
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(INK)
    .text(
      [GROUND_NOTICE, PROCEDURE_NOTICE, PLATFORM_NOTICE].join(" "),
      MARGIN,
      doc.y + 6,
      { width: CONTENT_W }
    );
}

// ─── 3. Calculations ────────────────────────────────────────────────────

function calculationPages(doc: Doc, result: DesignResult) {
  doc.addPage();
  sectionHeading(doc, "2. Calculation audit trail");
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(GREY)
    .text(
      `Calculations with reference to ${CERTIFICATE.standard}. Engine ${result.engineVersion}. Values below retain calculation precision. “TO CONFIRM” identifies an unverified clause or table attribution.`,
      { width: CONTENT_W }
    );
  for (const warning of result.warnings) {
    doc.moveDown(0.4);
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(ACCENT)
      .text(sanitizePdfText(warning), { width: CONTENT_W });
  }
  doc.moveDown(0.8);

  const labelW = 101,
    valueW = 126;
  const formulaW = CONTENT_W - labelW - valueW - 16;
  const formulaX = MARGIN + labelW + 8,
    valueX = MARGIN + CONTENT_W - valueW;
  for (let index = 0; index < result.steps.length; index++) {
    const step = result.steps[index];
    const heading = (continued: boolean) => {
      const title = `2.${index + 1}  ${step.title}${continued ? " (continued)" : ""}`;
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(INK)
        .text(sanitizePdfText(title), MARGIN, doc.y, { width: CONTENT_W });
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(GREY)
        .text(sanitizePdfText(step.reference), { width: CONTENT_W });
      const y = doc.y + 5;
      doc.rect(MARGIN, y, CONTENT_W, 17).fill(INK);
      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#ffffff")
        .text("Quantity", MARGIN + 4, y + 4, { lineBreak: false })
        .text("Formula and substituted values", formulaX, y + 4, {
          lineBreak: false,
        })
        .text("Result and units", valueX, y + 4, {
          width: valueW - 4,
          align: "right",
        });
      doc.x = MARGIN;
      doc.y = y + 17;
    };
    ensureSpace(doc, 105);
    heading(false);
    for (const entry of step.lines) {
      const name = sanitizePdfText(entry.symbol);
      const formula = sanitizePdfText(entry.formula);
      const substitution = sanitizePdfText(entry.substitution);
      const value = sanitizePdfText(auditValue(entry));
      const labelH = doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .heightOfString(name, { width: labelW - 4 });
      const formulaH = doc
        .font("Helvetica")
        .fontSize(8.5)
        .heightOfString(formula, { width: formulaW });
      const subH = doc
        .font("Courier")
        .fontSize(8)
        .heightOfString(substitution, { width: formulaW });
      const valueH = doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .heightOfString(value, { width: valueW - 4 });
      const height = Math.ceil(
        Math.max(labelH, formulaH + subH + 2, valueH) + 9
      );
      if (doc.y + height > A4[1] - MARGIN - 24) {
        doc.addPage();
        heading(true);
      }
      const y = doc.y;
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(INK)
        .text(name, MARGIN + 4, y + 4, { width: labelW - 4 });
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor(GREY)
        .text(formula, formulaX, y + 4, { width: formulaW });
      doc
        .font("Courier")
        .fontSize(8)
        .fillColor(INK)
        .text(substitution, formulaX, y + 6 + formulaH, { width: formulaW });
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .text(value, valueX, y + 4, { width: valueW - 4, align: "right" });
      doc
        .moveTo(MARGIN, y + height)
        .lineTo(MARGIN + CONTENT_W, y + height)
        .lineWidth(0.5)
        .strokeColor(RULE)
        .stroke();
      doc.x = MARGIN;
      doc.y = y + height;
    }
    doc.y += 15;
  }
}

// ─── 4. Drawings ────────────────────────────────────────────────────────

function titleBlock(
  doc: Doc,
  design: Design,
  issuedDate: string,
  drawingTitle: string,
  drawingNo: string
) {
  const h = 72;
  const y = A4[1] - MARGIN - 24 - h;
  doc.rect(MARGIN, y, CONTENT_W, h).lineWidth(1).strokeColor(INK).stroke();
  const col = CONTENT_W / 3;
  doc
    .moveTo(MARGIN + col, y)
    .lineTo(MARGIN + col, y + h)
    .stroke();
  doc
    .moveTo(MARGIN + 2 * col, y)
    .lineTo(MARGIN + 2 * col, y + h)
    .stroke();
  doc.font("Helvetica").fontSize(6.5).fillColor(GREY);
  doc.text("PROJECT", MARGIN + 6, y + 6);
  doc.text("DRAWING TITLE", MARGIN + col + 6, y + 6);
  doc.text("DRAWING No. / REV", MARGIN + 2 * col + 6, y + 6);
  doc.font("Helvetica-Bold").fontSize(8).fillColor(INK);
  doc.text(design.projectName || "—", MARGIN + 6, y + 15, {
    width: col - 12,
    height: 20,
    ellipsis: true,
  });
  doc.text(drawingTitle, MARGIN + col + 6, y + 15, { width: col - 12 });
  doc.text(
    `${design.certificateRef}-${drawingNo} / ${design.revision}`,
    MARGIN + 2 * col + 6,
    y + 15,
    { width: col - 12, height: 36 }
  );
  doc.font("Helvetica").fontSize(6.5).fillColor(GREY);
  doc.text(`REVIEWER: ${design.reviewerName}`, MARGIN + 6, y + 51, {
    width: col - 12,
    height: 17,
    ellipsis: true,
  });
  doc.text(`DATE: ${issuedDate}`, MARGIN + col + 6, y + 51, {
    width: col - 12,
    height: 17,
    ellipsis: true,
  });
  doc.text("SCALE: NTS   STATUS: ISSUED", MARGIN + 2 * col + 6, y + 51, {
    width: col - 12,
  });
}

// Both the browser and the pack render the same geometry. The title block is
// added only inside the guarded issue operation.
function drawView(
  doc: Doc,
  input: DesignInputs,
  view: View,
  thickness: number,
  top: number
) {
  const scale = CONTENT_W / sheetWidth;
  doc.save().translate(MARGIN, top).scale(scale);
  doc
    .rect(0, 0, sheetWidth, sheetHeight)
    .strokeColor("#92a7b5")
    .lineWidth(1.25)
    .stroke();
  for (const mark of platformSheet(input, view, thickness)) {
    if (mark.kind === "path") {
      doc.save().lineWidth(mark.width).strokeColor(mark.stroke);
      if (mark.dash) doc.dash(mark.dash[0], { space: mark.dash[1] });
      doc.path(mark.d);
      if (mark.fill) doc.fillAndStroke(mark.fill, mark.stroke);
      else doc.stroke();
      doc.restore();
    } else {
      doc
        .font(mark.bold ? "Helvetica-Bold" : "Helvetica")
        .fillColor(mark.ink)
        .fontSize(mark.size);
      const available =
        mark.align === "middle"
          ? 2 * Math.min(mark.x - 6, sheetWidth - mark.x - 6)
          : mark.align === "end"
            ? mark.x - 8
            : sheetWidth - mark.x - 8;
      const label = mark.value;
      if (doc.widthOfString(label) > available) {
        const font = (mark.size * available) / doc.widthOfString(label);
        if (font < 12)
          throw new Error("Reconcile dimensions before issuing this drawing.");
        doc.fontSize(font);
      }
      const dx =
        mark.align === "middle"
          ? doc.widthOfString(label) / 2
          : mark.align === "end"
            ? doc.widthOfString(label)
            : 0;
      doc.text(label, mark.x - dx, mark.y, {
        lineBreak: false,
        baseline: "alphabetic",
      });
    }
  }
  doc.restore();
  doc.x = MARGIN;
  doc.y = top + scale * sheetHeight + 16;
}

function drawingPages(
  doc: Doc,
  design: Design,
  inputs: DesignInputs,
  result: DesignResult,
  issuedDate: string
) {
  const d = result.designThicknessMm;
  doc.addPage();
  sectionHeading(doc, "3. Drawings");
  drawView(doc, inputs, "section", d, 94);
  subHeading(doc, "Section schedule");
  detailTable(doc, [
    ["Working platform D", d + " mm"],
    ["Track width W", inputs.W + " m"],
    ["Subgrade", inputs.subgradeType === "cohesive" ? "Cohesive" : "Granular"],
    [
      "Material",
      inputs.phiPlatform + " deg / " + inputs.gammaPlatform + " kN/m3",
    ],
    [
      "Reinforcement",
      inputs.useReinforcement ? "Tult " + inputs.Tult + " kN/m" : "None",
    ],
  ]);
  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(INK)
    .text(
      "Dimensions as labelled. This section describes the design build-up. Read it with the controlled site plan, material specification and project method. The breaks omit the site boundary.",
      MARGIN,
      doc.y + 10,
      { width: CONTENT_W, lineGap: 3 }
    );
  titleBlock(doc, design, issuedDate, "Working platform section", "D01");
  doc.addPage();
  sectionHeading(doc, "3. Drawings / Effective contact plans");
  drawView(doc, inputs, "case1", d, 95);
  drawView(doc, inputs, "case2", d, 374);
  titleBlock(doc, design, issuedDate, "Effective track load cases", "D02");
}

function projectPages(doc: Doc, design: Design, pack: PackRecord) {
  const start = (title: string) => {
    doc.addPage();
    sectionHeading(doc, title);
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(INK)
      .text(
        [
          design.projectName,
          design.siteLocation,
          design.certificateRef,
          "Rev " + design.revision,
        ]
          .filter(Boolean)
          .join("  /  "),
        MARGIN,
        doc.y,
        { width: CONTENT_W }
      );
    doc.moveDown(1.4);
  };
  function entry(k: PackKey) {
    const [, title] = packFields.find(([key]) => k === key)!;
    const body = sanitizePdfText(pack[k]);
    const metrics = { width: CONTENT_W, lineGap: 2 };
    const h = doc.font("Helvetica").fontSize(10).heightOfString(body, metrics);
    ensureSpace(doc, Math.min(h + 51, 340));
    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor(ACCENT)
      .text(title, MARGIN, doc.y);
    doc.moveDown(0.35);
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor(INK)
      .text(body, MARGIN, doc.y, metrics);
    doc.moveDown(1.2);
  }
  start("4. Risk assessment and method statement (RAMS)");
  entry("evidence");
  entry("extent");
  entry("risks");
  entry("method");
  entry("stop");
  ensureSpace(doc, 90);
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(INK)
    .text("Contractor implementation");
  doc
    .font("Helvetica")
    .fontSize(9.5)
    .text(
      "The contractor must review and adopt these arrangements for the actual work, confirm competent supervision, brief the team and retain the briefing record. Refer changes to the designer before proceeding.",
      { width: CONTENT_W, lineGap: 2 }
    );
  start("5. Inspection and test plan (ITP)");
  entry("testing");
  entry("release");
  ensureSpace(doc, 84);
  doc
    .font("Helvetica")
    .fontSize(9.5)
    .fillColor(INK)
    .text(
      "Record the responsible person, location, date, result, evidence reference and authority for release. Keep departures open until corrective work and reinspection are recorded. TWC means Temporary Works Coordinator.",
      MARGIN,
      doc.y,
      { width: CONTENT_W, lineGap: 2 }
    );
  doc.moveDown(1);
  const widths = [114, 224, CONTENT_W - 338];
  const row = (values: string[], head = false) => {
    const font = head ? "Helvetica-Bold" : "Helvetica";
    doc.font(font).fontSize(9.25);
    const h =
      Math.max(
        ...values.map((v, i) =>
          doc.heightOfString(v, { width: widths[i] - 14, lineGap: 1.5 })
        )
      ) + 17;
    if (doc.y + h > A4[1] - MARGIN - 28) {
      start("5. Inspection and test plan / continued");
      if (!head) heading();
    }
    const top = doc.y;
    let x = MARGIN;
    values.forEach((v, i) => {
      doc
        .rect(x, top, widths[i], h)
        .lineWidth(0.5)
        .fillAndStroke(head ? INK : i === 0 ? "#edf2f6" : "#ffffff", "#a5bac7");
      doc
        .fillColor(head ? "#ffffff" : INK)
        .font(font)
        .fontSize(9.25)
        .text(v, x + 7, top + 8, { width: widths[i] - 14, lineGap: 1.5 });
      x += widths[i];
    });
    doc.x = MARGIN;
    doc.y = top + h;
  };
  const heading = () =>
    row(["Stage / role", "Verification", "Record required"], true);
  heading();
  for (const [stage, role, scope, evidence] of inspectionStages)
    row([stage + "\n" + role, scope, evidence]);
  ensureSpace(doc, 78);
  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor(INK)
    .text(PLATFORM_NOTICE, MARGIN, doc.y + 14, { width: CONTENT_W });
}

function riskAssessmentPages(
  doc: Doc,
  design: Design,
  inputs: any,
  result: any,
  issuedDate: string
) {
  doc.addPage();
  sectionHeading(doc, "4. Working Platform Risk Assessment");

  const ra = generateRiskAssessment(
    {
      subgradeType:
        inputs?.subgradeType === "granular" ? "granular" : "cohesive",
      cu: inputs?.cu,
      phiSubgrade: inputs?.phiSubgrade,
      waterTableNear: !!inputs?.waterTableNear,
      useReinforcement: !!inputs?.useReinforcement,
      W: Number(inputs?.W) || 0,
      q1k: Number(inputs?.q1k) || 0,
      q2k: Number(inputs?.q2k) || 0,
    },
    {
      platformRequired: !!result?.platformRequired,
      designThicknessMm: Number(result?.designThicknessMm) || 0,
      status:
        result?.status === "fail" || result?.status === "warning"
          ? result.status
          : "pass",
    }
  );

  detailTable(doc, [
    ["Assessment", ra.title],
    ["Project", design.projectName || "—"],
    ["Certificate Reference", design.certificateRef],
    ["Reviewed by", design.reviewerName!],
    ["Date", issuedDate],
  ]);
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(GREY)
    .text(ra.scope, { width: CONTENT_W });
  doc.moveDown(0.4);
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(GREY)
    .text(
      "Risk rating = Likelihood (1-5) x Severity (1-5).  1-6 Low, 8-12 Medium, 15-25 High."
    );
  doc.moveDown(0.8);

  for (const item of ra.items) {
    const initial = riskRating(item.likelihood, item.severity);
    const residual = riskRating(item.residualLikelihood, item.residualSeverity);
    ensureSpace(doc, 90);
    const y0 = doc.y;
    doc
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .fillColor(INK)
      .text(`${item.id} — ${item.hazard}`, MARGIN, y0, { width: CONTENT_W });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(GREY)
      .text(`Persons at risk: ${item.persons}`, { width: CONTENT_W });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(INK)
      .text(
        `Initial risk: ${item.likelihood} x ${item.severity} = ${initial} (${riskBand(initial)})`,
        { continued: true }
      );
    doc
      .fillColor(GREY)
      .text(
        `    Residual risk: ${item.residualLikelihood} x ${item.residualSeverity} = ${residual} (${riskBand(residual)})`
      );
    doc.moveDown(0.2);
    doc.font("Helvetica-Bold").fontSize(8).fillColor(INK).text("Controls:");
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(INK)
      .list(item.controls, {
        bulletRadius: 1.1,
        textIndent: 12,
        width: CONTENT_W - 12,
      });
    doc.moveDown(0.3);
    doc
      .moveTo(MARGIN, doc.y)
      .lineTo(MARGIN + CONTENT_W, doc.y)
      .lineWidth(0.5)
      .strokeColor(RULE)
      .stroke();
    doc.moveDown(0.5);
  }

  ensureSpace(doc, 100);
  subHeading(doc, "General controls applying to all items");
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(INK)
    .list(ra.generalControls, {
      bulletRadius: 1.2,
      textIndent: 12,
      width: CONTENT_W - 12,
    });
}

// ─── 6. Notes ───────────────────────────────────────────────────────────

function notesPage(doc: Doc, hasPack: boolean) {
  doc.addPage();
  sectionHeading(
    doc,
    (hasPack ? "6" : "5") + ". Notes, Limitations & Inspection Requirements"
  );
  const notes: Array<[string, string]> = [
    [
      "Validity",
      "This design is valid only for the plant, loading, platform material and ground conditions stated in Section 1. Any change — including a different rig, attachment, or working method — requires a design review before work continues.",
    ],
    [
      "Ground conditions",
      "The design relies on the ground parameters supplied by the purchaser. Verify on site (proof-rolling, hand shear vane or plate testing as appropriate) before and during platform construction. If conditions differ from the design assumptions, stop and refer back to the designer.",
    ],
    [
      "Working Platform Certificate",
      "A Working Platform Certificate must be signed before plant is accepted onto the platform. The platform installer must confirm the as-built condition.",
    ],
    [
      "Inspection & maintenance",
      "Inspect the platform at the start of each shift, after adverse weather, and after any repair or alteration, with reference to BR 470 (BRE 2004). Repair ruts and surface damage with compacted granular fill. Keep inspection records with the Working Platform Certificate.",
    ],
    [
      "Temporary works management",
      "The platform is a temporary works item and must be managed under BS 5975:2024 with an appointed Temporary Works Coordinator. This pack should be incorporated into the site temporary works register.",
    ],
    [
      "Disclaimer",
      "This design pack has been prepared using the BRE470 Piling Mat Designer with reference to BR 470 (BRE 2004). The Temporary Works Coordinator must verify that actual site conditions match the design parameters before authorising installation.",
    ],
  ];
  for (const [title, body] of notes) {
    ensureSpace(doc, 60);
    doc.font("Helvetica-Bold").fontSize(10).fillColor(INK).text(title);
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(GREY)
      .text(body, { width: CONTENT_W });
    doc.moveDown(0.8);
  }
  doc.moveDown(1);
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(INK)
    .text(
      `Questions about this design pack: ${CERTIFICATE.email} | ${CERTIFICATE.phone}`,
      { width: CONTENT_W }
    );
}
