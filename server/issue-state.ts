/**
 * What a customer may be told about the state of a design.
 *
 * "issued" means an official artefact exists for an approved revision. No
 * design can reach it while issuance is held (see issuance-hold.ts), and
 * nothing on a legacy record counts as evidence of it: before the assurance
 * containment, completing payment set certificateIssued automatically with
 * no engineering check behind it.
 */
export type IssueState =
  | "awaiting_payment"
  | "awaiting_review"
  | "legacy_unverified"
  | "payment_reversed"
  | "issued";

export interface IssueStateSource {
  paymentStatus: string;
  certificateIssued: boolean | null;
}

/** Payment states that mean money was taken and then went back, in whole or part. */
const REVERSED = ["refunded", "part_refunded", "disputed", "dispute_lost"];

/**
 * @param hasStoredDocument a document is stored for the design's current
 *   revision (see server/assurance/issuance.ts). That is the only thing that
 *   makes a design "issued". It is false for every design while issuance is
 *   held, because nothing can be stored.
 */
export function issueStateOf(design: IssueStateSource, hasStoredDocument = false): IssueState {
  if (REVERSED.includes(design.paymentStatus)) return "payment_reversed";
  if (design.paymentStatus !== "completed") return "awaiting_payment";
  if (hasStoredDocument) return "issued";
  // Set only by payments taken before the containment. It records that a
  // certificate was generated on payment, not that anyone checked the design.
  if (design.certificateIssued) return "legacy_unverified";
  return "awaiting_review";
}
