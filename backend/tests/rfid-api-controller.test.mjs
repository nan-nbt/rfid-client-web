import test from 'node:test';
import assert from 'node:assert/strict';
import { RfidApiController } from '../http/rfid-api-controller.mjs';

function responseRecorder() {
  return { writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = body; } };
}
const request = (headers = {}, method = 'GET') => ({ headers: { host: 'app.test', ...headers }, method });

test('RFID controller rejects cross-origin requests and invalid HTTP methods', async () => {
  const controller = new RfidApiController({ expectedMethods: () => ['POST'], request: async () => assert.fail('must not call client') });
  let res = responseRecorder();
  await controller.handle(request({ origin: 'https://other.test' }), res, 'write', new URL('http://app.test/api/uhf/write'));
  assert.equal(res.status, 403);
  res = responseRecorder();
  await controller.handle(request({}, 'GET'), res, 'write', new URL('http://app.test/api/uhf/write'));
  assert.equal(res.status, 405);
});

test('RFID controller delegates an allowed same-origin operation and reports failures', async () => {
  let args;
  const controller = new RfidApiController({ expectedMethods: () => ['GET'], request: async (...values) => { args = values; return { status: 200, payload: { success: true } }; } });
  const res = responseRecorder();
  await controller.handle(request({ origin: 'http://app.test' }), res, 'inventory', new URL('http://app.test/api/uhf/inventory?connectionId=one'));
  assert.equal(res.status, 200);
  assert.deepEqual(args, ['inventory', '?connectionId=one', 'GET']);
  const unknown = responseRecorder();
  const unknownController = new RfidApiController({ expectedMethods: () => undefined, request: async () => assert.fail('must not call client') });
  await unknownController.handle(request(), unknown, 'missing', new URL('http://app.test'));
  assert.equal(unknown.status, 404);
  const failed = new RfidApiController({ expectedMethods: () => ['GET'], request: async () => { throw new Error('offline'); } });
  const failureResponse = responseRecorder();
  await failed.handle(request(), failureResponse, 'inventory', new URL('http://app.test'));
  assert.equal(failureResponse.status, 502);
});
