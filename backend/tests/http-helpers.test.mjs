import test from 'node:test';
import assert from 'node:assert/strict';
import { errorPayload, jsonResponse } from '../http/http-helpers.mjs';

test('errorPayload uses the standard error envelope', () => {
  assert.deepEqual(errorPayload(422, 'Invalid input', 'Bad value'), {
    success: false, status_code: 422, message: 'Invalid input', error: { message: 'Bad value' }
  });
});

test('jsonResponse sends no-store JSON with security headers', () => {
  let headers;
  let status;
  let body;
  jsonResponse({ writeHead(code, value) { status = code; headers = value; }, end(value) { body = value; } }, 201, { ok: true });
  assert.equal(status, 201);
  assert.equal(headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(headers['Cache-Control'], 'no-store');
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.deepEqual(JSON.parse(body), { ok: true });
});
