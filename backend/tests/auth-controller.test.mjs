import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthController } from '../http/auth-controller.mjs';
import { AuthSessionStore } from '../services/auth-session-store.mjs';

function responseRecorder() { return { headersSent: false, values: {}, setHeader(name, value) { this.values[name] = value; }, getHeader(name) { return this.values[name]; }, writeHead(status, headers) { this.status = status; Object.assign(this.values, headers); this.headersSent = true; }, end(body) { this.body = body; } }; }
const config = { oidcCookieName: 'sid', oidcSessionTtlSeconds: 120, oidcCookieSecure: true, basePath: '/app/', oidcRedirectUri: 'https://app.test/app/' };

test('auth controller reads cookies, builds secure cookies, and returns current session user', () => {
  const sessions = new AuthSessionStore(120);
  const controller = new AuthController(config, {}, sessions, { error() {} });
  assert.equal(controller.readCookie({ headers: { cookie: 'other=x; sid=abc' } }, 'sid'), 'abc');
  assert.match(controller.sessionCookie('abc'), /HttpOnly; SameSite=Lax; Max-Age=120; Secure/);
  const id = sessions.createSession({ id: 'u1' }, 'token', { name: 'User' });
  const res = responseRecorder();
  controller.handleCurrentUser({ method: 'GET', headers: { cookie: `sid=${id}` } }, res);
  assert.equal(res.status, 200);
  assert.equal(JSON.parse(res.body).user.id, 'u1');
});

test('auth controller starts PKCE sign-in and rejects cross-origin logout', async () => {
  const sessions = new AuthSessionStore(120);
  const controller = new AuthController(config, { async createAuthorizationRequest(args) { this.args = args; return { url: 'https://iam.test/login', verifier: 'verifier' }; } }, sessions, { error() {} });
  const res = responseRecorder();
  await controller.handleRoute({ method: 'GET', url: '/auth/login', headers: {} }, res, new URL('https://app.test/auth/login'));
  assert.equal(res.status, 303);
  assert.equal(res.values.Location, 'https://iam.test/login');
  assert.match(res.values['Set-Cookie'], /rfid_oidc_/);
  assert.equal(controller.provider.args.redirectUri, config.oidcRedirectUri);
  const logout = responseRecorder();
  await controller.handleRoute({ method: 'POST', headers: { origin: 'https://attacker.test', host: 'app.test' } }, logout, new URL('https://app.test/auth/logout'));
  assert.equal(logout.status, 403);
});

test('auth callback requires the browser binding before accepting a code', async () => {
  const sessions = new AuthSessionStore(120);
  const controller = new AuthController(config, { async exchangeCode() { assert.fail('invalid binding must not exchange code'); } }, sessions, { error() {} });
  sessions.createTransaction({ state: 'state', nonce: 'nonce', verifier: 'verifier', browserBinding: 'expected' });
  const res = responseRecorder();
  await controller.handleCallback({ method: 'GET', headers: { cookie: 'rfid_oidc_state=wrong' } }, res, new URL('https://app.test/?code=code&state=state'));
  assert.equal(res.status, 303);
  assert.equal(res.values.Location, '/app/?authError=1');
});

test('auth controller handles method restrictions, unknown routes, and login prompt selection', async () => {
  const sessions = new AuthSessionStore(120);
  let prompt;
  const controller = new AuthController(config, { async createAuthorizationRequest(args) { prompt = args.prompt; return { url: 'https://iam.test/login', verifier: 'v' }; } }, sessions, { error() {} });
  const denied = responseRecorder();
  await controller.handleRoute({ method: 'POST', headers: {} }, denied, new URL('https://app.test/auth/login'));
  assert.equal(denied.status, 405);
  const missed = responseRecorder();
  assert.equal(await controller.handleRoute({ method: 'GET', headers: {} }, missed, new URL('https://app.test/auth/other')), false);
  await controller.handleRoute({ method: 'GET', headers: {} }, responseRecorder(), new URL('https://app.test/auth/login?prompt=login'));
  assert.equal(prompt, 'login');
  const invalidPrompt = responseRecorder();
  await controller.handleRoute({ method: 'GET', headers: {} }, invalidPrompt, new URL('https://app.test/auth/login?prompt=unknown'));
  assert.equal(prompt, '');
});

test('auth callback rejects provider errors and reports failed token exchange safely', async () => {
  const sessions = new AuthSessionStore(120);
  const loggerEntries = [];
  const controller = new AuthController(config, { async exchangeCode() { throw new Error('provider detail'); } }, sessions, { error: (message) => loggerEntries.push(message) });
  sessions.createTransaction({ state: 'state', nonce: 'nonce', verifier: 'verifier', browserBinding: 'binding' });
  const providerError = responseRecorder();
  await controller.handleCallback({ method: 'GET', headers: { cookie: 'rfid_oidc_state=binding' } }, providerError, new URL('https://app.test/?error=access_denied&state=state'));
  assert.equal(providerError.values.Location, '/app/?authError=1');
  sessions.createTransaction({ state: 'state2', nonce: 'nonce', verifier: 'verifier', browserBinding: 'binding' });
  const failedExchange = responseRecorder();
  await controller.handleCallback({ method: 'GET', headers: { cookie: 'rfid_oidc_state2=binding' } }, failedExchange, new URL('https://app.test/?code=code&state=state2'));
  assert.equal(failedExchange.values.Location, '/app/?authError=1');
  assert.deepEqual(loggerEntries, ['Keycloak sign-in failed: provider detail']);
});

test('auth logout clears sessions and safely handles provider logout failures', async () => {
  const sessions = new AuthSessionStore(120);
  const errors = [];
  const controller = new AuthController(config, { async createLogoutUrl() { throw new Error('logout detail'); } }, sessions, { error: (message) => errors.push(message) });
  const sessionId = sessions.createSession({ id: 'u1' }, 'id-token', {});
  const res = responseRecorder();
  await controller.handleRoute({ method: 'POST', headers: { cookie: `sid=${sessionId}`, origin: 'https://app.test', host: 'app.test' } }, res, new URL('https://app.test/auth/logout'));
  assert.equal(res.values.Location, '/app/');
  assert.equal(sessions.getSession(sessionId), null);
  assert.match(res.values['Set-Cookie'], /Max-Age=0/);
  assert.deepEqual(errors, ['Could not end the Keycloak session: logout detail']);
});
