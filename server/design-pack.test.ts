/**
 * Tests for the Official Design Pack: risk assessment generator and PDF output.
 */
import { describe, it, expect } from "vitest";
import { generateRiskAssessment, riskBand, riskRating } from "../shared/risk-assessment";
import { generateDesignPackPdf, signoffRecord, type PackSource } from "./pdf";
import type { Design } from "../drizzle/schema";

const cohesiveInputs = {
  subgradeType: "cohesive" as const,
  cu: 40,
  useReinforcement: true,
  W: 0.7,
  q1k: 140,
  q2k: 190,
};

const passResult = {
  platformRequired: true,
  designThicknessMm: 450,
  status: "pass" as const,
};

function makeDesign(overrides: Partial<Design> = {}): Design {
  return {
    id: 1,
    userId: 1,
    certificateRef: "BRE470-2026-00001",
    stripePaymentIntentId: null,
    stripeSessionId: "cs_test_123",
    amountPence: 29999,
    currency: "gbp",
    paymentStatus: "completed",
    projectName: "Test Project",
    siteLocation: "Test Site",
    clientName: "Test Client",
    calculationInputs: { ...cohesiveInputs, phiPlatform: 40, gammaPlatform: 20, L1: 3.6, L2: 3.1, Tult: 30 },
    calculationResult: {
      ...passResult,
      platformMaterialAdequate: true,
      unreinforcedThickness: 0.62,
      reinforcedThickness: 0.45,
      designThickness: 0.45,
      summary: "A 450 mm reinforced platform is required.",
      steps: [
        {
          id: "factors",
          title: "Bearing Capacity & Shape Factors",
          description: "Derived from BRE470 tables.",
          formula: "Nc = 5.14",
          values: { Nc: 5.14, "N_γp": 109 },
          result: "OK",
          unit: "",
          status: "info",
        },
      ],
    },
    certificateIssued: true,
    certificateIssuedAt: new Date("2026-08-01"),
    customerEmail: "buyer@example.com",
    packEmailStatus: "pending",
    packEmailedAt: null,
    packEmailError: null,
    createdAt: new Date("2026-08-01"),
    ...overrides,
  } as Design;
}

describe("Risk rating helpers", () => {
  it("multiplies likelihood by severity", () => {
    expect(riskRating(4, 5)).toBe(20);
  });

  it("bands ratings into Low/Medium/High", () => {
    expect(riskBand(5)).toBe("Low");
    expect(riskBand(6)).toBe("Low");
    expect(riskBand(8)).toBe("Medium");
    expect(riskBand(12)).toBe("Medium");
    expect(riskBand(15)).toBe("High");
    expect(riskBand(25)).toBe("High");
  });
});

describe("Risk assessment generator", () => {
  it("always includes the core platform hazards", () => {
    const ra = generateRiskAssessment(cohesiveInputs, passResult);
    const ids = ra.items.map(i => i.id);
    expect(ids).toContain("RA-01"); // bearing failure
    expect(ids).toContain("RA-02"); // subgrade deterioration
    expect(ids).toContain("RA-05"); // edge failure
    expect(ids).toContain("RA-06"); // degradation
    expect(ids).toContain("RA-07"); // buried services
  });

  it("includes the reinforcement hazard only when reinforcement is used", () => {
    const withReinf = generateRiskAssessment(cohesiveInputs, passResult);
    expect(withReinf.items.some(i => i.id === "RA-04")).toBe(true);

    const without = generateRiskAssessment({ ...cohesiveInputs, useReinforcement: false }, passResult);
    expect(without.items.some(i => i.id === "RA-04")).toBe(false);
  });

  it("includes the groundwater hazard for granular subgrades with high water table", () => {
    const granular = {
      subgradeType: "granular" as const,
      phiSubgrade: 35,
      waterTableNear: true,
      useReinforcement: false,
      W: 0.7,
      q1k: 140,
      q2k: 190,
    };
    const ra = generateRiskAssessment(granular, passResult);
    expect(ra.items.some(i => i.id === "RA-03")).toBe(true);

    const dry = generateRiskAssessment({ ...granular, waterTableNear: false }, passResult);
    expect(dry.items.some(i => i.id === "RA-03")).toBe(false);
  });

  it("adds a do-not-construct hazard when the design failed", () => {
    const ra = generateRiskAssessment(cohesiveInputs, { ...passResult, status: "fail" });
    const item = ra.items.find(i => i.id === "RA-08");
    expect(item).toBeDefined();
    expect(item!.controls.join(" ")).toContain("DO NOT construct");
  });

  it("embeds the design thickness and track pressures into the controls", () => {
    const ra = generateRiskAssessment(cohesiveInputs, passResult);
    const bearing = ra.items.find(i => i.id === "RA-01")!;
    const allControls = bearing.controls.join(" ");
    expect(allControls).toContain("450 mm");
    expect(allControls).toContain("q1k = 140 kPa");
  });

  it("residual risk never exceeds initial risk", () => {
    const ra = generateRiskAssessment(cohesiveInputs, passResult);
    for (const item of ra.items) {
      expect(riskRating(item.residualLikelihood, item.residualSeverity))
        .toBeLessThanOrEqual(riskRating(item.likelihood, item.severity));
    }
  });
});

/** A fully signed, synthetic pack source: everything the renderer would need. */
function makeSource(overrides: Partial<Design> = {}): PackSource {
  const design = makeDesign(overrides);
  const signer = (role: "designer" | "checker" | "approver", signerName: string) => ({
    role,
    signerName,
    competenceBasis: "Synthetic test signer, not a real qualification",
    organisation: "Synthetic Engineering Ltd",
    checkCategory: 1,
    signedAt: "2026-12-01T09:30:00.000Z",
  });
  return {
    design,
    revisionNo: 1,
    inputs: design.calculationInputs,
    result: design.calculationResult,
    inputHash: "a".repeat(64),
    resultHash: "b".repeat(64),
    engineVersion: "synthetic",
    signoffs: [signer("designer", "Dee Designer"), signer("checker", "Chi Checker"), signer("approver", "Abe Approver")],
    issuedAt: "2026-12-01T10:00:00.000Z",
  };
}

describe("Official design pack issuance hold", () => {
  // The renderer is shut by the release interlock. It stays shut even when it
  // is handed everything a genuine issue would have: a paid design, and a
  // revision signed by a designer, a checker and an approver.
  it("refuses to render an official pack, even for a paid and fully signed design", async () => {
    await expect(generateDesignPackPdf(makeSource())).rejects.toThrow(
      /disabled pending verified engineering checking and approval/
    );
  });

  it("is not unlocked by the legacy certificateIssued flag", async () => {
    const legacy = makeSource({
      paymentStatus: "completed",
      certificateIssued: true,
      certificateIssuedAt: new Date("2026-08-01"),
      packEmailStatus: "sent",
    });
    await expect(generateDesignPackPdf(legacy)).rejects.toThrow(/disabled pending/);
  });

  it("is not unlocked by any environment variable", async () => {
    const saved = { ...process.env };
    try {
      for (const name of ["CERTIFICATE_APPROVED", "ISSUANCE_ENABLED", "ALLOW_ISSUANCE", "NODE_ENV"]) {
        process.env[name] = name === "NODE_ENV" ? "test" : "true";
        await expect(generateDesignPackPdf(makeSource())).rejects.toThrow(/disabled pending/);
      }
    } finally {
      process.env = saved;
    }
  });

  it("the interlock is the first thing the renderer and the issue function do", async () => {
    const { readFileSync } = await import("node:fs");
    const body = (file: string, fn: string) => {
      const src = readFileSync(file, "utf8");
      const start = src.indexOf(fn);
      return src.slice(src.indexOf("{\n", src.indexOf(")", start)) + 2).trimStart();
    };
    expect(body("server/pdf.ts", "export async function generateDesignPackPdf(")).toMatch(/^holdIssuance\(\);/);
    expect(body("server/assurance/issuance.ts", "export async function issueRevision(")).toMatch(/^\/\/[^\n]*\n\s*releaseInterlock\(\);/);
    const hold = readFileSync("server/issuance-hold.ts", "utf8");
    // No condition of any kind on the throw.
    expect(hold).toMatch(/export function assertOfficialIssuanceDisabled\(\): never \{\n  throw new Error\(/);
  });
});

describe("who the pack says signed it", () => {
  it("names the people on the sign-off records, in their roles", () => {
    const record = signoffRecord(makeSource());
    expect(record.map(r => [r.label, r.name])).toEqual([
      ["Designed by", "Dee Designer"],
      ["Checked by", "Chi Checker"],
      ["Approved by", "Abe Approver"],
    ]);
    expect(record[0].signedAt).toBe("2026-12-01 09:30 UTC");
    expect(record[0].detail).toContain("Synthetic Engineering Ltd");
  });

  it.each(["designer", "checker", "approver"] as const)("cannot be produced without the %s", role => {
    const source = makeSource();
    source.signoffs = source.signoffs.filter(s => s.role !== role);
    expect(() => signoffRecord(source)).toThrow(new RegExp(`without a ${role} sign-off`));
  });

  it("the renderer has no fixed signatory, signature or certification statement", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("server/pdf.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(src).not.toMatch(/CERTIFICATE\.designer|CERTIFICATE\.title/);
    expect(src).not.toMatch(/I certify/i);
    expect(src).not.toMatch(/calculationInputs|calculationResult|certificateIssued/);
  });
});
