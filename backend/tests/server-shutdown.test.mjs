import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { AppServer } from '../http/app-server.mjs';

test('AppServer listen binds an ephemeral port, accepts a request, and reports startup', async (context) => {
  const messages = [];
  const auth = { async handleRoute() { return false; }, getUser: () => ({ id: 'test-user' }) };
  const server = new AppServer(
    { basePath: '/', host: '127.0.0.1', port: 0 },
    { async handle(_req, res) { res.writeHead(200); res.end('ready'); } },
    { async handle(_req, res) { res.writeHead(200); res.end('static'); }, notFound(res) { res.writeHead(404); res.end(); } },
    auth,
    { async handle() {} },
    { info: (message) => messages.push(message), error() {} }
  );
  const listening = once(server.server, 'listening');
  assert.equal(server.listen(), server.server);
  await listening;
  context.after(() => new Promise((resolve) => server.server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.server.address().port}/api/uhf/inventory`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'ready');
  assert.equal(messages.length, 1);
});
