/** Release interlock. Deliberately no environment switch or legacy flag bypass. */
export function assertOfficialIssuanceDisabled(): never {
  throw new Error('Official design issuance is disabled pending verified engineering checking and approval.');
}

/**
 * Whether the paid design pack can be bought.
 *
 * Closed while issuance is held. The pack cannot be issued, so an open
 * checkout would take payment for something this system refuses to deliver.
 * A constant in code rather than an environment variable, so that opening it
 * is a reviewed change and not a deployment setting. Open it only together
 * with a fulfilment route the customer has been told about.
 */
const PAID_DESIGN_CHECKOUT_OPEN: boolean = false;

export function isPaidDesignCheckoutOpen(): boolean {
  return PAID_DESIGN_CHECKOUT_OPEN;
}

export const PAID_DESIGN_CHECKOUT_CLOSED_MESSAGE =
  'Design packs are issued after engineering review and cannot be bought online at present. Please contact us to have this design reviewed.';
