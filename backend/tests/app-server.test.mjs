import test from 'node:test';
import assert from 'node:assert/strict';
import { AppServer } from '../http/app-server.mjs';

function responseRecorder() { return { headersSent: false, writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; }, end(body) { this.body = body; } }; }
function app(basePath = '/') {
  const calls = [];
  const auth = { async handleRoute() { return false; }, async handleCallback() { calls.push('callback'); }, getUser: () => null };
  const staticController = { async handle(...args) { calls.push(['static', ...args]); }, notFound(res) { res.status = 404; } };
  const server = new AppServer({ basePath, host: '127.0.0.1', port: 0 }, { handle: async () => calls.push('api') }, staticController, auth, { handle: async () => calls.push('barcode') }, { error() {} });
  return { server, calls };
}

test('AppServer maps application base paths and redirects the missing trailing slash', async () => {
  const { server, calls } = app('/rfid/');
  assert.equal(server.createApplicationUrl(new URL('http://app.test/rfid/assets/app.js')).pathname, '/assets/app.js');
  assert.equal(server.createApplicationUrl(new URL('http://app.test/outside')), null);
  const res = responseRecorder();
  await server.handle({ url: '/rfid', method: 'GET' }, res);
  assert.equal(res.status, 308);
  assert.equal(res.headers.Location, '/rfid/');
  assert.deepEqual(calls, []);
  server.server.close();
});

test('AppServer serves public login assets and protects APIs and private pages', async () => {
  const { server, calls } = app('/');
  let res = responseRecorder();
  await server.handle({ url: '/assets/app.js', method: 'GET' }, res);
  assert.equal(calls[0][0], 'static');
  res = responseRecorder();
  await server.handle({ url: '/api/uhf/inventory', method: 'GET' }, res);
  assert.equal(res.status, 401);
  res = responseRecorder();
  await server.handle({ url: '/api/barcode-information', method: 'GET' }, res);
  assert.equal(res.status, 401);
  res = responseRecorder();
  await server.handle({ url: '/private', method: 'GET' }, res);
  assert.equal(res.status, 302);
  assert.equal(res.headers.Location, '/auth/login');
  res = responseRecorder();
  await server.handle({ url: '/private', method: 'POST' }, res);
  assert.equal(res.status, 401);
  res = responseRecorder();
  await server.handle({ url: '/?code=x&state=s', method: 'GET' }, res);
  assert.equal(calls.at(-1), 'callback');
  server.server.close();
});

test('AppServer sends authenticated API routes to their controllers', async () => {
  const { server, calls } = app('/');
  server.authController.getUser = () => ({ id: 'user' });
  await server.handle({ url: '/api/uhf/inventory?q=1', method: 'GET' }, responseRecorder());
  await server.handle({ url: '/api/barcode-information?barcode=B1', method: 'GET' }, responseRecorder());
  assert.deepEqual(calls.slice(-2), ['api', 'barcode']);
  server.server.close();
});

test('AppServer handles unknown, logged-in static, and downstream error responses', async () => {
  const { server, calls } = app('/');
  server.authController.getUser = () => ({ id: 'user' });
  await server.handle({ url: '/private', method: 'GET' }, responseRecorder());
  assert.equal(calls.at(-1)[0], 'static');
  const outsideBasePath = app('/rfid/');
  const missing = responseRecorder();
  await outsideBasePath.server.handle({ url: '/outside', method: 'GET' }, missing);
  assert.equal(missing.status, 404);
  outsideBasePath.server.server.close();
  const failingServer = app('/').server;
  failingServer.logger.error = (message) => { failingServer.errorMessage = message; };
  failingServer.staticController.handle = async () => { throw new Error('private details'); };
  const failure = responseRecorder();
  await failingServer.handle({ url: '/assets/fail.js', method: 'GET' }, failure);
  assert.equal(failure.status, 500);
  assert.equal(JSON.parse(failure.body).message, 'Internal Server Error');
  assert.equal(failingServer.errorMessage, 'Request handling failed: private details');
  server.server.close();
  failingServer.server.close();
});
