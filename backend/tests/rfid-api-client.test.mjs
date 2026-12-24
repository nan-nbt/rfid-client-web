import test from 'node:test';
import assert from 'node:assert/strict';
import { RfidApiClient } from '../services/rfid-api-client.mjs';

const response = (status, body) => ({ status, text: async () => body });

test('RFID client allowlists operations and methods', () => {
  const client = new RfidApiClient({ apiBase: 'https://reader.test' }, { getToken: async () => 'token' }, async () => response(200, '{}'));
  assert.deepEqual(client.expectedMethods('power'), ['GET', 'POST']);
  assert.equal(client.expectedMethods('invalid'), undefined);
});

test('RFID client sends a bearer token and uses a fresh socket for connect', async () => {
  const calls = [];
  const client = new RfidApiClient({ apiBase: 'https://reader.test' }, { getToken: async () => 'secret-token' },
    async (...args) => { calls.push(['normal', ...args]); return response(200, '{"success":true}'); },
    async (...args) => { calls.push(['fresh', ...args]); return response(201, '{"connectionId":"dev"}'); });
  assert.deepEqual(await client.request('connect', '?host=reader.test'), { status: 201, payload: { connectionId: 'dev' } });
  assert.equal(calls[0][0], 'fresh');
  assert.equal(calls[0][1].toString(), 'https://reader.test/api/uhf/connect?host=reader.test');
  assert.equal(calls[0][2].headers.Authorization, 'Bearer secret-token');
  await client.request('inventory', '');
  assert.equal(calls[1][0], 'normal');
});

test('RFID client rejects unsupported methods, wraps transport failures and handles invalid JSON', async () => {
  const client = new RfidApiClient({ apiBase: 'https://reader.test' }, { getToken: async () => 'token' }, async () => response(502, 'not-json'));
  await assert.rejects(client.request('write', '', 'GET'), /Unsupported method GET for write/);
  const result = await client.request('inventory', '');
  assert.equal(result.payload.message, 'Invalid API response');
  const failing = new RfidApiClient({ apiBase: 'https://reader.test' }, { getToken: async () => 'token' }, async () => { throw new Error('offline'); });
  await assert.rejects(failing.request('inventory', ''), /RFID API inventory request failed: offline/);
});
