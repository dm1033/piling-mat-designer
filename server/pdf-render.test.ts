/**
 * Checks that the reworked renderer runs end to end.
 *
 * The release interlock is replaced for this file only. The source is
 * synthetic and says so in every name; the bytes are checked in memory and
 * discarded (set KEEP_SYNTHETIC_PDF to a path to look at the layout). Nothing
 * here is, or could be mistaken for, an issued design pack.
 */
import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { screenDesign } from "../shared/design-screening";

vi.mock("./issuance-hold", async importOriginal => ({
  ...(await importOriginal<typeof import("./issuance-hold")>()),
  assertOfficialIssuanceDisabled: () => {},
}));

const { generateDesignPackPdf } = await import("./pdf");

const inputs = { subgradeType: "cohesive", cu: 40, phiPlatform: 40, gammaPlatform: 20, W: 0.7, L1: 3.6, L2: 3.1, q1k: 200, q2k: 300, useReinforcement: false };

function source() {
  const outcome = screenDesign(inputs);
  if (!outcome.inScope) throw new Error("fixture is out of scope");
  const signer = (role: "designer" | "checker" | "approver") => ({
    role,
    signerName: `SYNTHETIC ${role.toUpperCase()} (NOT A REAL SIGNATORY)`,
    competenceBasis: "Synthetic test data. No qualification is claimed.",
    organisation: "Synthetic Test Fixture",
    checkCategory: 1,
    signedAt: "2026-12-01T09:30:00.000Z",
  });
  return {
    design: { certificateRef: "SYNTHETIC-TEST-00000", projectName: "SYNTHETIC TEST — NOT A DESIGN", siteLocation: "Nowhere", clientName: "Nobody" },
    revisionNo: 3,
    inputs: outcome.inputs,
    result: outcome.result,
    inputHash: "a".repeat(64),
    resultHash: "b".repeat(64),
    engineVersion: "synthetic",
    signoffs: [signer("designer"), signer("checker"), signer("approver")],
    issuedAt: "2026-12-01T10:00:00.000Z",
  };
}

describe("the pack renderer, with the interlock replaced and synthetic data", () => {
  it("produces a multi-page PDF from a revision and its sign-offs", async () => {
    const pdf = await generateDesignPackPdf(source());
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const pages = (pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;
    expect(pages).toBeGreaterThanOrEqual(6);
    if (process.env.KEEP_SYNTHETIC_PDF) writeFileSync(process.env.KEEP_SYNTHETIC_PDF, pdf);
  });

  it("refuses to render with a sign-off missing, even with the interlock replaced", async () => {
    const s = source();
    s.signoffs = s.signoffs.slice(0, 2);
    await expect(generateDesignPackPdf(s)).rejects.toThrow(/without a approver sign-off/);
  });
});
