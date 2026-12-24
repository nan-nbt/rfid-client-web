import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessTokenProvider } from '../services/access-token-provider.mjs';

const config = { grantType: 'client_credentials', clientId: 'client', clientSecret: 'secret', scope: 'read', tokenUrl: 'https://iam.test/token' };

test('token provider shares concurrent requests and reuses an unexpired token', async () => {
  let calls = 0;
  let resolveFetch;
  const provider = new AccessTokenProvider(config, async (_url, options) => {
    calls += 1;
    assert.equal(options.method, 'POST');
    assert.equal(new URLSearchParams(options.body).get('client_secret'), 'secret');
    await new Promise((resolve) => { resolveFetch = resolve; });
    return { ok: true, json: async () => ({ access_token: 'access', expires_in: 300 }) };
  });
  const first = provider.getToken();
  const second = provider.getToken();
  await new Promise((resolve) => setImmediate(resolve));
  resolveFetch();
  assert.deepEqual(await Promise.all([first, second]), ['access', 'access']);
  assert.equal(await provider.getToken(), 'access');
  assert.equal(calls, 1);
});

test('token provider rejects denied responses and transport errors', async () => {
  const denied = new AccessTokenProvider(config, async () => ({ ok: false, status: 401, json: async () => ({ error: 'denied' }) }));
  await assert.rejects(denied.getToken(), /token request rejected: denied/);
  const offline = new AccessTokenProvider(config, async () => { throw new Error('offline'); });
  await assert.rejects(offline.getToken(), /token request failed: offline/);
});

test('token provider retries requests after rejected or unparseable token responses', async () => {
  let calls = 0;
  const provider = new AccessTokenProvider(config, async () => {
    calls += 1;
    return calls === 1
      ? { ok: false, status: 503, json: async () => ({ error_description: 'temporarily unavailable' }) }
      : { ok: true, status: 200, json: async () => { throw new Error('bad json'); } };
  });
  await assert.rejects(provider.getToken(), /temporarily unavailable/);
  await assert.rejects(provider.getToken(), /HTTP 200/);
  assert.equal(calls, 2);
});

test('token provider does not reuse a token inside the one-minute refresh window', async () => {
  let now = 1_000_000;
  const originalNow = Date.now;
  Date.now = () => now;
  let calls = 0;
  try {
    const provider = new AccessTokenProvider(config, async () => ({ ok: true, json: async () => ({ access_token: `token-${++calls}`, expires_in: 300 }) }));
    assert.equal(await provider.getToken(), 'token-1');
    assert.equal(await provider.getToken(), 'token-1');
    now += 241_000;
    assert.equal(await provider.getToken(), 'token-2');
    assert.equal(calls, 2);
  } finally { Date.now = originalNow; }
});
