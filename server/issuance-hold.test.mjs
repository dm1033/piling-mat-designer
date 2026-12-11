import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertOfficialIssuanceDisabled } from './issuance-hold.ts';
test('official issuance fails closed', () => {
  assert.throws(() => assertOfficialIssuanceDisabled(), /disabled pending verified engineering/);
});
test('environment flag cannot bypass the hold', () => {
  process.env.CERTIFICATE_APPROVED = 'true';
  assert.throws(() => assertOfficialIssuanceDisabled());
  delete process.env.CERTIFICATE_APPROVED;
});
