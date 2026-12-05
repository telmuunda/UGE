import test from 'node:test';
import assert from 'node:assert/strict';
import { revokeConsent } from './consent.mjs';

test('revocation removes accepted consent and clears progress when saving rejection fails', () => {
  let consent = 'accepted';
  let progressSaved = true;

  assert.throws(() => revokeConsent(
    () => { consent = null; },
    () => { throw new Error('cookie write failed'); },
    () => { progressSaved = false; },
  ), AggregateError);

  assert.equal(consent, null);
  assert.equal(progressSaved, false);
});
