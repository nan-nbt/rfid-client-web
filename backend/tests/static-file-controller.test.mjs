import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StaticFileController } from '../http/static-file-controller.mjs';

async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'rfid-static-test-'));
  await mkdir(join(root, 'assets'));
  await writeFile(join(root, 'index.html'), '<main>test</main>');
  await writeFile(join(root, 'assets', 'main-1234567890.js'), 'code');
  return root;
}
function responseRecorder() { return { writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = body; } }; }

test('static controller serves the built app and immutable hashed assets', async (context) => {
  const root = await setup();
  context.after(() => rm(root, { recursive: true, force: true }));
  const controller = new StaticFileController(root);
  const res = responseRecorder();
  await controller.handle({ method: 'GET' }, res, '/');
  assert.equal(res.status, 200);
  assert.equal(res.body.toString(), '<main>test</main>');
  assert.equal(res.headers['Content-Type'], 'text/html; charset=utf-8');
  const asset = responseRecorder();
  await controller.handle({ method: 'GET' }, asset, '/assets/main-1234567890.js');
  assert.match(asset.headers['Cache-Control'], /immutable/);
});

test('static controller rejects traversal, malformed paths, and unsupported methods', async (context) => {
  const root = await setup();
  context.after(() => rm(root, { recursive: true, force: true }));
  const controller = new StaticFileController(root);
  const escaped = responseRecorder();
  await controller.handle({ method: 'GET' }, escaped, '/%2e%2e/secret');
  assert.equal(escaped.status, 404);
  const malformed = responseRecorder();
  await controller.handle({ method: 'GET' }, malformed, '/%xx');
  assert.equal(malformed.status, 404);
  const method = responseRecorder();
  await controller.handle({ method: 'POST' }, method, '/');
  assert.equal(method.status, 404);
  assert.equal(controller.isHashedAsset('assets/app-12345678.js'), true);
  assert.equal(controller.isHashedAsset('index.html'), false);
});
