/**
 * What a customer may be told about the state of a design.
 *
 * "issued" means an official artefact exists for an approved revision. No
 * design can reach it while issuance is held (see issuance-hold.ts), and
 * nothing on a legacy record counts as evidence of it: before the assurance
 * containment, completing payment set certificateIssued automatically with
 * no engineering check behind it.
 */
export type IssueState = "awaiting_payment" | "awaiting_review" | "legacy_unverified" | "issued";

export interface IssueStateSource {
  paymentStatus: string;
  certificateIssued: boolean | null;
}

export function issueStateOf(design: IssueStateSource): IssueState {
  if (design.paymentStatus !== "completed") return "awaiting_payment";
  // Set only by payments taken before the containment. It records that a
  // certificate was generated on payment, not that anyone checked the design.
  if (design.certificateIssued) return "legacy_unverified";
  return "awaiting_review";
}
