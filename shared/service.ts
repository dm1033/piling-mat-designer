import { REVIEW_NOTICE } from "./review";

export const COMPANY = "Temporary Works Consulting & Design Ltd";
export const CONTACT = "david@temporaryworksconsulting.com";
export const REGISTERED_OFFICE =
  "71–75 Shelton Street, Covent Garden, London WC2H 9JQ";
export const CONSULTANCY = "https://www.temporaryworksconsulting.com";
export const QUOTE_URL =
  CONSULTANCY + "/quote.html?need=working-platform-piling-mat";
export const TRUSTPILOT_URL =
  "https://uk.trustpilot.com/review/www.temporaryworksconsulting.com";
export const SITE = "https://www.bre470pilingmatdesign.com";
export const PRICE_PENCE = 30_000;
export const PRICE = "£" + (PRICE_PENCE / 100).toFixed(2);
export const VALUE = `Preliminary BR 470 piling mat thickness in minutes — free. Engineer-reviewed design pack ${PRICE}.`;
export const TIMING =
  "There is no fixed turnaround. If you need a particular date, agree it with us in writing before paying. Missing information can delay the review.";
export const REFUND =
  "If the reviewer rejects your submission, we refund the full amount you paid to the original payment method through Stripe. We email the reason and confirm the refund once Stripe has processed it.";

export const FAQ = [
  [
    "What can I calculate for free?",
    "You can enter site, platform and plant data and see a preliminary thickness with reference to BR 470 (BRE 2004) Appendix A. The calculation steps, cross-section and both load-case plans are free to view without an account.",
  ],
  [
    "Where do I get the plant loads?",
    "Use the rig supplier’s loading sheet for the actual plant configuration. The rig catalogue provides indicative geometry only. Check the track width and both effective lengths, then enter each characteristic track pressure yourself.",
  ],
  [
    "What if the calculator refuses my inputs?",
    "Check the units and source records. Do not change a value just to obtain a result. A slope steeper than 1 in 10, unusual loading or ground outside the supported range needs a bespoke assessment.",
  ],
  [
    `What happens when I pay ${PRICE}?`,
    REVIEW_NOTICE +
      " You receive a reference by email. Use the reference and your checkout email to track progress and reply to any question.",
  ],
  ["How long will the review take?", TIMING],
  ["What happens if the reviewer rejects the submission?", REFUND],
  [
    "Does the pack replace the site’s Working Platform Certificate?",
    "No. The design requires competent review under the project temporary works procedure. A Working Platform Certificate must be signed before plant is accepted onto the platform.",
  ],
] as const;
