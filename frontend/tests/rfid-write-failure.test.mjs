import test from 'node:test';
import assert from 'node:assert/strict';
import { createRfidResponseError, shouldContinueAfterRfidWriteError } from '../js/features/rfid-write-failure.js';

test('RFID errors preserve response detail and identify confirmed client failures', () => {
  const rejected = createRfidResponseError({ status: 422 }, { success: false, message: 'Rejected', error: { message: 'Bad EPC' } });
  assert.equal(rejected.message, '422: Bad EPC');
  assert.equal(rejected.confirmedFailure, true);
  assert.equal(shouldContinueAfterRfidWriteError(rejected), true);
});

test('ambiguous and authorization errors are not treated as confirmed write failures', () => {
  for (const status of [401, 403, 408, 500]) {
    const error = createRfidResponseError({ status }, { success: false, message: 'Failed' });
    assert.equal(error.confirmedFailure, false);
    assert.equal(shouldContinueAfterRfidWriteError(error), false);
  }
  assert.equal(createRfidResponseError({ status: 422 }, { success: false, message: 'Invalid API response' }).confirmedFailure, false);
});
