import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { requestWithFreshConnection } from '../services/fresh-http-request.mjs';

test('fresh HTTP request sends method and body and exposes response helpers', async (context) => {
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => { res.statusCode = 201; res.end(JSON.stringify({ method: req.method, body: Buffer.concat(chunks).toString() })); });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const result = await requestWithFreshConnection(`http://127.0.0.1:${server.address().port}/`, { method: 'POST', body: 'payload' });
  assert.equal(result.status, 201);
  assert.equal(result.ok, true);
  assert.deepEqual(await result.json(), { method: 'POST', body: 'payload' });
  assert.match(await result.text(), /payload/);
});

test('fresh HTTP request rejects unsupported protocols', () => {
  assert.throws(() => requestWithFreshConnection('ftp://example.test'), /Unsupported request protocol: ftp:/);
});
