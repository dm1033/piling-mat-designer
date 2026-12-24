import {
  COMPANY,
  CONTACT,
  REGISTERED_OFFICE,
  TIMING,
  REFUND,
  PRICE,
} from "./service";
import {
  GROUND_NOTICE,
  PLATFORM_NOTICE,
  PROCEDURE_NOTICE,
  REVIEW_NOTICE,
} from "./review";

// Preserve the text accepted for each version when changing the terms.
export const TERMS_VERSION = "2026-12-24" as const;
export const startChoices = [
  "business",
  "consumer_now",
  "consumer_later",
] as const;
export type StartChoice = (typeof startChoices)[number];
export const startLabels: Record<StartChoice, string> = {
  business: "Business or professional order",
  consumer_now: "Personal order · request an early start",
  consumer_later: "Personal order · wait for cancellation period to end",
};
export const earlyRequest =
  "I expressly request that the service start during my 14-day cancellation period. I understand I may have to pay for work done if I cancel and that I lose the right to cancel once the service is fully performed.";
export const laterRequest =
  "We will wait until the 14-day cancellation period has ended before starting the engineering review.";
export const termsSections = [
  [
    "Who supplies the service",
    `${COMPANY} is registered in England and Wales, company number 17198188. Our registered office is ${REGISTERED_OFFICE}. Contact ${CONTACT} or 07900 984900 about a submission, cancellation or complaint.`,
  ],
  [
    "What you are buying",
    `The ${PRICE} price covers one engineering review of one working platform design for the project, plant configuration, loading cases and site information you submit. Stripe shows the total in GBP, including any valid discount, before you pay. The contract starts when payment is confirmed. ${REVIEW_NOTICE}`,
    "If issued, the PDF includes a design record, calculations with reference to BR 470 (BRE 2004), dimensioned drawings, a risk assessment and method statement (RAMS), an inspection and test plan (ITP), the review record and limitations. David Miller must personally check the project before issue. The contractor must complete and adopt the site-specific arrangements and keep inspection records. A site inspection, ground investigation, independent checking appointment and supervision of construction are outside this service unless separately agreed in writing.",
  ],
  [
    "Your information and site duties",
    `Provide complete, accurate site records, plant loads and supplier references. You must have permission to supply them. ${GROUND_NOTICE} Tell us if any input changes. Do not apply the design to other locations, plant or conditions. Ask us to agree the scope and cost of any further work before proceeding.`,
    `Free results and samples are preliminary and must never be used for construction. ${PROCEDURE_NOTICE} ${PLATFORM_NOTICE}`,
  ],
  [
    "Review and delivery",
    TIMING +
      " Where no time is agreed, we will perform the service within a reasonable time. We may ask questions by email. Reply through the status page with your reference and checkout email. We send an issued PDF to the checkout address.",
  ],
  [
    "Rejection and refunds",
    REFUND +
      " Your bank may take additional time to display the refund. Contact us promptly if you think a charge or a document is incorrect.",
  ],
  [
    "Consumer cancellation",
    `If you are buying as a consumer, you normally have 14 days after the day the contract is made to cancel without giving a reason. Email ${CONTACT} or write to our registered office with a clear statement before the deadline. Include your reference if available. You may use the model wording below. This cancellation right does not normally apply to business purchases.`,
    "You can ask us to begin during that period. If you expressly request an early start and cancel after work begins, we may charge a proportionate amount for work already supplied where the law permits. You lose the cancellation right on full performance only if you expressly requested the early start and acknowledged this consequence. Otherwise we wait until the period ends to begin.",
    "We return any amount due without undue delay and within 14 days of being told of your cancellation, using the original payment method unless otherwise agreed, without a refund fee.",
    `Model cancellation notice — To ${COMPANY}, ${REGISTERED_OFFICE}, ${CONTACT}. I give notice that I cancel my contract for the following service [service and reference], ordered on [date]. [Your name, address and date. Add your signature if sending on paper.]`,
  ],
  [
    "Use of the documents and liability",
    "You may share an issued revision with those who need it for that project. Keep its reference, limitations and revision intact. We retain ownership of our material. You must obtain a fresh review before relying on changed information.",
    "We are responsible for providing the agreed service with reasonable care and skill. Subject to applicable law, we are not responsible for loss caused by inaccurate information, changes outside our control or use outside the agreed scope. Any separately agreed limits apply only where lawful. Nothing limits liability for death or personal injury caused by negligence, fraud or any liability that cannot lawfully be limited. Your statutory rights remain unaffected.",
  ],
  [
    "Complaints and applicable law",
    `Email ${CONTACT} with your reference and concern. These terms are governed by the law of England and Wales. Consumers retain mandatory protections and any right to bring proceedings where they live.`,
  ],
] as const;

export function receiptTerms(version: string, choice: StartChoice) {
  if (version === LEGACY_TERMS_VERSION)
    return [previousHeadings[choice], ...previousSections].join("\n\n");
  if (version !== TERMS_VERSION) throw new Error("Unknown terms version");
  return [
    "Paid design pack terms · " + version,
    startLabels[choice],
    choice === "consumer_now"
      ? earlyRequest
      : choice === "consumer_later"
        ? laterRequest
        : "",
    ...termsSections.map(section => section.join("\n")),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// Frozen receipt from c01d0e7. A retried receipt must use the exact words
// agreed at checkout, independently of future prices or service descriptions.
export const LEGACY_TERMS_VERSION = "2026-12-21";
export const LEGACY_PRICE_PENCE = 29_999;
const previousHeadings = {
  business:
    "Paid design pack terms · 2026-12-21\n\nBusiness or professional order",
  consumer_now:
    "Paid design pack terms · 2026-12-21\n\nPersonal order · request an early start\n\nI expressly request that the service start during my 14-day cancellation period. I understand I may have to pay for work done if I cancel and that I lose the right to cancel once the service is fully performed.",
  consumer_later:
    "Paid design pack terms · 2026-12-21\n\nPersonal order · wait for cancellation period to end\n\nWe will wait until the 14-day cancellation period has ended before starting the engineering review.",
} as const;
const previousSections = [
  "Who supplies the service\nTemporary Works Consulting & Design Ltd is registered in England and Wales, company number 17198188. Our registered office is 71–75 Shelton Street, Covent Garden, London WC2H 9JQ. Contact david@temporaryworksconsulting.com or 07900 984900 about a submission, cancellation or complaint.",
  "What you are buying\nThe £299.99 price covers one engineering review of one working platform design for the project, plant configuration, loading cases and site information you submit. Stripe shows the total in GBP, including any valid discount, before you pay. The contract starts when payment is confirmed. Payment submits your inputs for engineering review. The pack is issued only once the design has been reviewed and approved.\nIf issued, the PDF includes a design record, calculations with reference to BR 470 (BRE 2004), drawings, risk assessment, review record and limitations. A site inspection, ground investigation, independent checking appointment and supervision of construction are outside this service unless separately agreed in writing.",
  "Your information and site duties\nProvide complete, accurate site records, plant loads and supplier references. You must have permission to supply them. Results are subject to project-specific ground investigation and verified plant loads. Tell us if any input changes. Do not apply the design to other locations, plant or conditions. Ask us to agree the scope and cost of any further work before proceeding.\nFree results and samples are preliminary and must never be used for construction. The design requires competent review under the project temporary works procedure. Remember that a Working Platform Certificate must be signed before plant is accepted onto the platform.",
  "Review and delivery\nThere is no fixed turnaround. If you need a particular date, agree it with us in writing before paying. Missing information can delay the review. Where no time is agreed, we will perform the service within a reasonable time. We may ask questions by email. Reply through the status page with your reference and checkout email. We send an issued PDF to the checkout address.",
  "Rejection and refunds\nIf the reviewer rejects your submission, we refund the full amount you paid to the original payment method through Stripe. We email the reason and confirm the refund once Stripe has processed it. Your bank may take additional time to display the refund. Contact us promptly if you think a charge or a document is incorrect.",
  "Consumer cancellation\nIf you are buying as a consumer, you normally have 14 days after the day the contract is made to cancel without giving a reason. Email david@temporaryworksconsulting.com or write to our registered office with a clear statement before the deadline. Include your reference if available. You may use the model wording below. This cancellation right does not normally apply to business purchases.\nYou can ask us to begin during that period. If you expressly request an early start and cancel after work begins, we may charge a proportionate amount for work already supplied where the law permits. You lose the cancellation right on full performance only if you expressly requested the early start and acknowledged this consequence. Otherwise we wait until the period ends to begin.\nWe return any amount due without undue delay and within 14 days of being told of your cancellation, using the original payment method unless otherwise agreed, without a refund fee.\nModel cancellation notice — To Temporary Works Consulting & Design Ltd, 71–75 Shelton Street, Covent Garden, London WC2H 9JQ, david@temporaryworksconsulting.com. I give notice that I cancel my contract for the following service [service and reference], ordered on [date]. [Your name, address and date. Add your signature if sending on paper.]",
  "Use of the documents and liability\nYou may share an issued revision with those who need it for that project. Keep its reference, limitations and revision intact. We retain ownership of our material. You must obtain a fresh review before relying on changed information.\nWe are responsible for providing the agreed service with reasonable care and skill. Subject to applicable law, we are not responsible for loss caused by inaccurate information, changes outside our control or use outside the agreed scope. Any separately agreed limits apply only where lawful. Nothing limits liability for death or personal injury caused by negligence, fraud or any liability that cannot lawfully be limited. Your statutory rights remain unaffected.",
  "Complaints and applicable law\nEmail david@temporaryworksconsulting.com with your reference and concern. These terms are governed by the law of England and Wales. Consumers retain mandatory protections and any right to bring proceedings where they live.",
] as const;
