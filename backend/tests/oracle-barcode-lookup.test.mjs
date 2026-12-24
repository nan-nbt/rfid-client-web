import test from 'node:test';
import assert from 'node:assert/strict';
import { OracleBarcodeController, createOracleBarcodeLookup } from '../services/oracle-barcode-lookup.mjs';

function responseRecorder() { return { writeHead(status) { this.status = status; }, end(body) { this.body = JSON.parse(body); } }; }
const req = (method = 'GET', headers = {}) => ({ method, headers: { host: 'app.test', ...headers } });

test('barcode controller applies origin, method, and input validation before lookup', async () => {
  const lookup = { findByBarcode: async () => [], findByRfidCodes: async () => [] };
  const controller = new OracleBarcodeController(lookup);
  let res = responseRecorder();
  await controller.handle(req('GET', { origin: 'https://other.test' }), res, new URL('http://app.test/?barcode=x'));
  assert.equal(res.status, 403);
  res = responseRecorder();
  await controller.handle(req('POST'), res, new URL('http://app.test/?barcode=x'));
  assert.equal(res.status, 405);
  res = responseRecorder();
  await controller.handle(req(), res, new URL('http://app.test/?barcode=x&rfidCode=AAAAAAAAAAAAAAAAAAAA'));
  assert.equal(res.status, 400);
  res = responseRecorder();
  await controller.handle(req(), res, new URL('http://app.test/?rfidCode=bad'));
  assert.equal(res.status, 400);
});

test('barcode controller validates barcode constraints and caps RFID code count', async () => {
  let calls = 0;
  const controller = new OracleBarcodeController({ async findByBarcode() { calls += 1; return []; }, async findByRfidCodes() { calls += 1; return []; } });
  for (const query of ['?barcode=', `?barcode=${'x'.repeat(257)}`, '?barcode=a&barcode=b', `?rfidCode=${Array.from({ length: 1001 }, (_, index) => index.toString(16).toUpperCase().padStart(20, '0')).join(',')}`]) {
    const res = responseRecorder();
    await controller.handle(req(), res, new URL(`http://app.test/${query}`));
    assert.equal(res.status, 400);
  }
  assert.equal(calls, 0);
});

test('barcode controller deduplicates RFID codes and returns lookup results', async () => {
  let received;
  const controller = new OracleBarcodeController({ findByRfidCodes: async (codes) => { received = codes; return [{ barcode: 'B1' }]; } });
  const res = responseRecorder();
  await controller.handle(req(), res, new URL('http://app.test/?rfidCode=AAAAAAAAAAAAAAAAAAAA,BBBBBBBBBBBBBBBBBBBB&rfidCode=AAAAAAAAAAAAAAAAAAAA'));
  assert.deepEqual(received, ['AAAAAAAAAAAAAAAAAAAA', 'BBBBBBBBBBBBBBBBBBBB']);
  assert.deepEqual(res.body.data, [{ barcode: 'B1' }]);
  const failure = responseRecorder();
  await new OracleBarcodeController({ findByBarcode: async () => { throw new Error('secret db error'); } }).handle(req(), failure, new URL('http://app.test/?barcode=B1'));
  assert.equal(failure.status, 502);
  assert.equal(failure.body.error.message, 'Could not retrieve barcode information from the database.');
  assert.throws(() => createOracleBarcodeLookup({ dbDriver: 'unsupported' }), /Unsupported Oracle database driver/);
});
