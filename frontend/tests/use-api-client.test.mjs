import test from 'node:test';
import assert from 'node:assert/strict';
import { after, before } from 'node:test';
import { createFrontendTestServer } from './test-support.mjs';

let isSuccessfulResponse;
let useApiClient;
let frontend;
const originalFetch = globalThis.fetch;
before(async () => {
  frontend = await createFrontendTestServer();
  ({ isSuccessfulResponse, useApiClient } = await frontend.load('composables/use-api-client.js'));
});
after(async () => { await frontend?.close(); globalThis.fetch = originalFetch; });

function withBrowser(operation) {
  const original = ['window', 'document', 'localStorage', 'fetch'].map((key) => [key, globalThis[key]]);
  globalThis.window = frontend.window;
  globalThis.document = frontend.window.document;
  globalThis.localStorage = frontend.window.localStorage;
  return Promise.resolve().then(operation).finally(() => {
    for (const [key, value] of original) value === undefined ? delete globalThis[key] : globalThis[key] = value;
  });
}

test('API response success requires an OK response and no explicit failure', () => {
  assert.equal(isSuccessfulResponse({ ok: true }, { success: true }), true);
  assert.equal(isSuccessfulResponse({ ok: true }, { success: false }), false);
  assert.equal(isSuccessfulResponse({ ok: false }, { success: true }), false);
});

test('API client builds requests, tracks activity, and clears its log', () => withBrowser(async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => { calls.push([new URL(url), options]); return { ok: true, status: 200, statusText: 'OK', json: async () => ({ success: true, data: [] }) }; };
  const client = useApiClient();
  assert.deepEqual((await client.request('GET', 'inventory', { connectionId: 'c1', skip: '', codes: ['a', 'b'], omitted: null })).data, []);
  assert.equal(calls[0][0].searchParams.get('connectionId'), 'c1');
  assert.deepEqual(calls[0][0].searchParams.getAll('codes'), ['a', 'b']);
  assert.equal(client.entries.value.length, 1);
  client.clearLog();
  assert.equal(client.entries.value.length, 0);
}));

test('API client records network failures and directs unauthorized requests to sign-in', () => withBrowser(async () => {
  const assigned = [];
  frontend.window.location.assign = (url) => assigned.push(url);
  const client = useApiClient();
  globalThis.fetch = async () => { throw new Error('offline'); };
  await assert.rejects(client.request('GET', 'inventory'), /Could not reach the client server/);
  assert.equal(client.entries.value[0].success, false);
  globalThis.fetch = async () => ({ ok: false, status: 401, statusText: 'Unauthorized', json: async () => ({ success: false, message: 'Unauthorized' }) });
  await assert.rejects(client.request('GET', 'inventory'));
  assert.deepEqual(assigned, ['/auth/login']);
}));

test('API client records malformed JSON response reads as failed network activity', () => withBrowser(async () => {
  globalThis.fetch = async () => ({ ok: true, status: 200, statusText: 'OK', json: async () => { throw new Error('invalid JSON'); } });
  const client = useApiClient();
  await assert.rejects(client.request('GET', 'inventory'), /Could not reach the client server or RFID API/);
  assert.equal(client.entries.value.length, 1);
  assert.equal(client.entries.value[0].success, false);
  assert.match(client.entries.value[0].detail, /invalid JSON/);
}));
