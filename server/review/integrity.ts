import { createHash } from "node:crypto";
import type { Design } from "../../drizzle/schema";
import { TRPCError } from "@trpc/server";
import {
  calculateDesign,
  type DesignInputs,
} from "../../client/src/lib/bre470-calc";
import { PILING_RIGS } from "../../client/src/lib/rig-database";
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
>;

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

const positive = z.number().positive().finite();
const basic = {
  phiPlatform: z.number().min(35).max(45),
  gammaPlatform: positive,
  W: positive,
  L1: positive,
  L2: positive,
  q1k: positive,
  q2k: positive,
  useReinforcement: z.boolean(),
  Tult: positive.optional(),
};
export const submissionInputs = z
  .discriminatedUnion("subgradeType", [
    z.object({
      ...basic,
      subgradeType: z.literal("cohesive"),
      cu: z.number().min(20).max(80),
    }),
    z.object({
      ...basic,
      subgradeType: z.literal("granular"),
      phiSubgrade: z.number().min(25).max(50),
      gammaSubgrade: positive,
      waterTableNear: z
        .boolean()
        .refine(v => !v, "Bespoke assessment required for a high water table"),
    }),
  ])
  .refine(
    v => !v.useReinforcement || !!v.Tult,
    "Reinforcement strength required"
  );

export function calculateSubmission(input: DesignInputs, rigId?: string) {
  const result = calculateDesign(input);
  if (
    !result.platformRequired ||
    result.designThicknessMm <= 0 ||
    result.status === "fail" ||
    !result.platformMaterialAdequate ||
    !Number.isFinite(result.designThicknessMm) ||
    result.designThicknessMm >= 3000
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Bespoke assessment required. Review the calculation warnings.",
    });
  }
  const rig = PILING_RIGS.find(r => r.id === rigId);
  if (rigId && !rig)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Unknown plant model.",
    });
  const rigSource = rig
    ? [
        rig.manufacturer,
        rig.model,
        "Catalogue selection, source date unverified. Confirm actual geometry.",
      ].join(" ")
    : "Manual geometry supplied by customer";
  return { calculationResult: result, rigSource };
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
    !row.reviewedAt ||
    !Number.isFinite(row.reviewedAt.getTime()) ||
    !row.reviewNotes?.trim() ||
    !row.revision?.trim() ||
    row.approvalHash !== approvalHash(row)
  ) {
    throw new Error("Named review required for this revision");
  }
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
