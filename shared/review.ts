export const REVIEW_NOTICE =
  "Payment submits your inputs for engineering review. The pack is issued only once the design has been reviewed and approved.";
export const PRELIMINARY = "PRELIMINARY — NOT FOR CONSTRUCTION";
export const GROUND_NOTICE =
  "Results are subject to project-specific ground investigation and verified plant loads.";
export const PROCEDURE_NOTICE =
  "The design requires competent review under the project temporary works procedure.";
export const PLATFORM_NOTICE =
  "Remember that a Working Platform Certificate must be signed before plant is accepted onto the platform.";
export const reviewStates = [
  "DRAFT",
  "PAID_AWAITING_REVIEW",
  "UNDER_REVIEW",
  "QUERIED",
  "APPROVED",
  "ISSUED",
  "REJECTED_REFUNDED",
] as const;
export type ReviewState = (typeof reviewStates)[number];

export const statusLabels: Record<ReviewState, string> = {
  DRAFT: "Awaiting payment",
  PAID_AWAITING_REVIEW: "Received for review",
  UNDER_REVIEW: "Under review",
  QUERIED: "Information needed",
  APPROVED: "Review complete · awaiting issue",
  ISSUED: "Pack issued",
  REJECTED_REFUNDED: "Rejected and refunded",
};
export function statusLabel(state: ReviewState, payment: string) {
  if (payment === "refund_pending") return "Refund in progress";
  if (payment === "on_hold") return "Payment under investigation";
  return statusLabels[state];
}

const allowed: Record<ReviewState, readonly ReviewState[]> = {
  DRAFT: ["PAID_AWAITING_REVIEW"],
  PAID_AWAITING_REVIEW: ["UNDER_REVIEW", "REJECTED_REFUNDED"],
  UNDER_REVIEW: ["QUERIED", "APPROVED", "REJECTED_REFUNDED"],
  QUERIED: ["UNDER_REVIEW", "REJECTED_REFUNDED"],
  APPROVED: ["ISSUED", "REJECTED_REFUNDED"],
  ISSUED: [],
  REJECTED_REFUNDED: [],
};

export function canTransition(from: ReviewState, to: ReviewState) {
  return allowed[from]?.includes(to) ?? false;
}
