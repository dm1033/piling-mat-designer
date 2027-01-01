import { readProjectPack } from "./project-record";
import { createHash } from "node:crypto";
import type { Design } from "../../drizzle/schema";
import { TRPCError } from "@trpc/server";
import { calculateDesign, type DesignInputs } from "../../shared/bre470-calc";
import { getRigById, rigProvenance } from "../../shared/rig-database";
import { z } from "zod";

export function sha256(data: string | Buffer) {
  return createHash("sha256").update(data).digest("hex");
}

// MySQL JSON does not retain object key order. Arrays remain ordered.
function digest(value: unknown) {
  return sha256(
    JSON.stringify(value, (_key, item) =>
      item && typeof item === "object" && !Array.isArray(item)
        ? Object.fromEntries(
            Object.keys(item)
              .sort()
              .map(k => [k, item[k]])
          )
        : item
    )
  );
}

type Submission = Pick<
  Design,
  | "certificateRef"
  | "projectName"
  | "siteLocation"
  | "clientName"
  | "userId"
  | "calculationInputs"
  | "calculationResult"
  | "rigSource"
  | "loadSource"
  | "sandbox"
> &
  Partial<Pick<Design, "termsVersion" | "startChoice">>;

export function snapshotHash(row: Submission) {
  return digest([
    row.certificateRef,
    row.userId,
    row.projectName,
    row.siteLocation,
    row.clientName,
    row.calculationInputs,
    row.calculationResult,
    row.rigSource,
    row.loadSource,
    row.sandbox,
    // Preserve existing hashes for orders genuinely predating these fields.
    ...(row.termsVersion || row.startChoice
      ? [row.termsVersion, row.startChoice]
      : []),
  ]);
}

export function approvalHash(row: Design) {
  return digest([
    snapshotHash(row),
    row.id,
    row.reviewerId,
    row.reviewerName,
    row.reviewedAt,
    row.revision,
    row.reviewNotes,
    row.customerEmail,
    row.stripePaymentIntentId,
    row.amountPence,
    row.currency,
  ]);
}

// This schema strips client-only fields. The pure engine is the single source
// for limits, refusal messages, arithmetic and the trace saved for the reviewer.
const basic = {
  slopePercent: z.number(),
  unusualLoading: z.boolean(),
  phiPlatform: z.number(),
  gammaPlatform: z.number(),
  W: z.number(),
  L1: z.number(),
  L2: z.number(),
  q1k: z.number(),
  q2k: z.number(),
  useReinforcement: z.boolean(),
  Tult: z.number().optional(),
};
export const submissionInputs = z.discriminatedUnion("subgradeType", [
  z.object({ ...basic, subgradeType: z.literal("cohesive"), cu: z.number() }),
  z.object({
    ...basic,
    subgradeType: z.literal("granular"),
    phiSubgrade: z.number(),
    gammaSubgrade: z.number(),
    waterTableNear: z.boolean(),
  }),
]);

export function calculateSubmission(input: DesignInputs, rigId?: string) {
  const result = calculateDesign(input);
  if (result.status === "refuse")
    throw new TRPCError({ code: "BAD_REQUEST", message: result.reason });
  const rig = getRigById(rigId);
  if (rigId && !rig)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Unknown plant model.",
    });
  const changed =
    rig && (rig.W !== input.W || rig.L1 !== input.L1 || rig.L2 !== input.L2);
  const rigSource = rig
    ? rigProvenance(rig) +
      (changed
        ? " · customer edited geometry"
        : " · confirm geometry with the supplier")
    : "Manual geometry supplied by customer";
  return { calculationResult: result, rigSource };
}

// Do not treat pre-screening snapshots as current when starting a decision
// or issuing. Existing issued documents are still served from their archive.
export function assertCurrentCalculation(row: Design) {
  const result = calculateDesign(row.calculationInputs);
  if (
    result.status === "refuse" ||
    digest(result) !== digest(row.calculationResult)
  )
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Calculation is outside scope or has changed. A new submission is required.",
    });
}

export function assertSnapshot(row: Design) {
  if (!row.snapshotHash || row.snapshotHash !== snapshotHash(row)) {
    throw new Error(
      "Missing or altered submission. Manual reconciliation required."
    );
  }
}

export function assertReviewed(row: Design) {
  assertSnapshot(row);
  if (
    row.paymentStatus !== "completed" ||
    !row.stripePaymentIntentId ||
    row.refundReason ||
    row.refundId ||
    !row.reviewerId ||
    !row.reviewerName?.trim() ||
    (!row.sandbox && row.reviewerName !== "David Miller") ||
    !row.reviewedAt ||
    !Number.isFinite(row.reviewedAt.getTime()) ||
    !row.reviewNotes?.trim() ||
    !row.revision?.trim() ||
    row.approvalHash !== approvalHash(row)
  ) {
    throw new Error("Named review required for this revision");
  }
  readProjectPack(row.termsVersion, row.reviewNotes);
}

export function assertIssued(row: Design) {
  if (
    row.reviewState !== "ISSUED" ||
    !row.certificateIssued ||
    !row.certificateIssuedAt
  ) {
    throw new Error("A document is available only for an issued design");
  }
  assertReviewed(row);
  if (row.certificateIssuedAt < row.reviewedAt!)
    throw new Error("Invalid issue date");
}
