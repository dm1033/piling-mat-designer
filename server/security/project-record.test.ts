import { it, expect, describe } from "vitest";
import { packFields, type PackRecord } from "../../shared/project-pack";
import { recordReview, readProjectPack } from "../review/project-record";
import { TERMS_VERSION, LEGACY_TERMS_VERSION } from "../../shared/terms";
import { reviewerAction } from "../review/workflow";
import {
  approvalHash,
  snapshotHash,
  assertReviewed,
} from "../review/integrity";
import type { Design } from "../../drizzle/schema";

const pack = Object.fromEntries(
  packFields.map(([key]) => [key, "TEST DATA / " + key])
) as PackRecord;
const privateNote = "Never export this note";
const stored = recordReview(TERMS_VERSION, privateNote, pack);

function reviewed() {
  const row = {
    id: 1,
    termsVersion: TERMS_VERSION,
    paymentStatus: "completed",
    stripePaymentIntentId: "pi_test",
    reviewerId: 15,
    reviewerName: "David Miller",
    reviewedAt: new Date(),
    revision: "T00",
    reviewNotes: stored,
    sandbox: false,
  } as Design;
  row.snapshotHash = snapshotHash(row);
  row.approvalHash = approvalHash(row);
  return row;
}
describe("Signed-off project scope", () => {
  it("requires an actual pack and rejects an unrecognised terms version", () => {
    expect(() => recordReview(TERMS_VERSION, "internal")).toThrow();
    expect(() => readProjectPack("unknown", stored)).toThrow();
    expect(() => readProjectPack(TERMS_VERSION, "internal")).toThrow();
    expect(readProjectPack(LEGACY_TERMS_VERSION, "internal")).toBeNull();
    expect(recordReview(LEGACY_TERMS_VERSION, "internal")).toBe("internal");
  });
  it.each(packFields.map(([k]) => k))(
    "rejects missing or invalid %s and invalidates a changed value",
    key => {
      for (const value of ["   ", "\u0000", "a".repeat(1201)]) {
        const payload = {
          action: "approve",
          confirmed: true,
          note: privateNote,
          designId: 1,
          version: 1,
          revision: "T",
          pack: { ...pack, [key]: value },
        };
        expect(reviewerAction.safeParse(payload).success).toBe(false);
      }
      const row = reviewed();
      expect(() => assertReviewed(row)).not.toThrow();
      row.reviewNotes = recordReview(TERMS_VERSION, privateNote, {
        ...pack,
        [key]: "changed",
      });
      expect(() => assertReviewed(row)).toThrow();
    }
  );
  it("exports only customer fields and requires David on the live path", () => {
    expect(readProjectPack(TERMS_VERSION, stored)).toEqual(pack);
    expect(
      JSON.stringify(readProjectPack(TERMS_VERSION, stored))
    ).not.toContain(privateNote);
    const row = reviewed();
    row.reviewerName = "Different reviewer";
    row.approvalHash = approvalHash(row);
    expect(() => assertReviewed(row)).toThrow();
  });
});
