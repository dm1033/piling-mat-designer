/** Release interlock. Deliberately no environment switch or legacy flag bypass. */
export function assertOfficialIssuanceDisabled(): never {
  throw new Error('Official design issuance is disabled pending verified engineering checking and approval.');
}
