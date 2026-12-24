import test from 'node:test';
import assert from 'node:assert/strict';
import { createRfidResponseError, shouldContinueAfterRfidWriteError } from '../js/features/rfid-write-failure.js';

test('identifies an explicit unsuccessful client error as a confirmed failed write', () => {
  const error = createRfidResponseError({ status: 400 }, { success: false }, 'Reader rejected write.');

  assert.equal(error.status, 400);
  assert.equal(error.confirmedFailure, true);
  assert.equal(shouldContinueAfterRfidWriteError(error), true);
});

test('does not classify successful, malformed, timeout, or server-error responses as confirmed write failures', () => {
  const cases = [
    [{ status: 200 }, { success: true }, false],
    [{ status: 200 }, { message: 'No success field' }, false],
    [{ status: 200 }, null, false],
    [{ status: 400 }, { success: false, message: 'Invalid API response' }, false],
    [{ status: 200 }, { success: false }, false],
    [{ status: 401 }, { success: false }, false],
    [{ status: 403 }, { success: false }, false],
    [{ status: 408 }, { success: false }, false],
    [{ status: 500 }, { success: false }, false],
    [{ status: 502 }, { success: false }, false]
  ];

  for (const [response, payload, expected] of cases) {
    const error = createRfidResponseError(response, payload, 'Request failed.');
    assert.equal(error.confirmedFailure, expected);
    assert.equal(shouldContinueAfterRfidWriteError(error), false);
  }
  assert.equal(shouldContinueAfterRfidWriteError(new Error('Network unavailable.')), false);
});
