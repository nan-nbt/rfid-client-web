import test from 'node:test';
import assert from 'node:assert/strict';
import { compareEpcs, findBarcodeRecord, findUniqueBarcodeRow, parseSingleTag, readAndLookupSingleTag } from '../js/features/tag-verification-state.js';

const epc = '0123456789ABCDEF01230001';

test('single-tag parser validates EPC and normalizes TID', () => {
  assert.deepEqual(parseSingleTag([{ epc: ` ${epc.toLowerCase()} `, tid: 'aa bb' }]), { epc, rfidCode: epc.slice(0, 20), tid: 'AABB' });
  assert.equal(parseSingleTag([]), null);
  assert.equal(parseSingleTag([{ epc: 'bad' }]), null);
});

test('barcode lookup accepts exactly one matching valid barcode record', () => {
  const row = { barcode: 'B1', rfidCode: epc.slice(0, 20), dem: '0001' };
  assert.equal(findUniqueBarcodeRow([row], 'B1'), row);
  assert.equal(findUniqueBarcodeRow([row, row], 'B1'), null);
  assert.deepEqual(findBarcodeRecord([row], 'B1').storedEpc, epc);
  assert.equal(findBarcodeRecord([{ ...row, dem: 'bad' }], 'B1'), null);
  assert.equal(compareEpcs(epc.toLowerCase(), epc), true);
  assert.equal(compareEpcs(epc, 'bad'), false);
});

test('single-tag verification attempts inventory even if barcode lookup fails', async () => {
  const calls = [];
  const result = await readAndLookupSingleTag(async (_method, endpoint, params) => {
    calls.push(endpoint);
    if (endpoint === 'barcode-information') throw new Error('DB offline');
    return { data: [{ epc, tid: 'AABB' }] };
  }, 'connection', 'B1');
  assert.deepEqual(calls, ['barcode-information', 'inventory']);
  assert.equal(result.tag.epc, epc);
  assert.equal(result.tagCount, 1);
  assert.match(result.barcodeError.message, /DB offline/);
});
