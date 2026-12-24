import test from 'node:test';
import assert from 'node:assert/strict';
import { barcodeCodesForMode, clearModeInventory, createModeInventory, markBarcodeLookupStarted, recordReadOnlyInventory, recordSuccessfulWrite, shouldLookupBarcodes } from '../js/features/authorization-inventory-state.js';

const epc = '0123456789ABCDEF01230001';

test('read-only inventory records scan time and deduplicated lookup codes', () => {
  const inventory = createModeInventory();
  recordReadOnlyInventory(inventory, [{ epc }, { epc: ` ${epc.toLowerCase()} ` }, { epc: 'bad' }], 'now');
  assert.equal(inventory.readOnly.tags[0].scannedAt, 'now');
  assert.deepEqual(barcodeCodesForMode(inventory, 'readOnly'), ['0123456789ABCDEF0123']);
  assert.equal(inventory.readOnly.barcodeStatus, 'loading');
  assert.equal(shouldLookupBarcodes(inventory.readOnly, ['0123456789ABCDEF0123']), true);
  markBarcodeLookupStarted(inventory.readOnly, ['0123456789ABCDEF0123']);
  assert.equal(shouldLookupBarcodes(inventory.readOnly, ['0123456789ABCDEF0123']), false);
  assert.equal(shouldLookupBarcodes({ hasScanned: false, barcodeLookupSignature: '', barcodeStatus: 'idle' }, ['code']), false);
  assert.equal(shouldLookupBarcodes({ hasScanned: true, barcodeLookupSignature: '', barcodeStatus: 'loading' }, []), false);
});

test('read-only scans clear stale lookups when codes change or tags disappear', () => {
  const inventory = createModeInventory();
  const codeA = epc.slice(0, 20);
  recordReadOnlyInventory(inventory, [{ epc }], 'first');
  inventory.readOnly.barcodeRows = [{ barcode: 'old' }];
  inventory.readOnly.barcodeStatus = 'ready';
  const nextEpc = 'ABCDEF0123456789ABCD0001';
  recordReadOnlyInventory(inventory, [{ epc: nextEpc }], 'second');
  assert.deepEqual(inventory.readOnly.barcodeRows, []);
  assert.equal(inventory.readOnly.barcodeStatus, 'loading');
  recordReadOnlyInventory(inventory, [], 'third');
  assert.equal(inventory.readOnly.barcodeStatus, 'empty');
  assert.notEqual(codeA, nextEpc.slice(0, 20));
});

test('successful writes update an existing tag and reset only the chosen mode', () => {
  const inventory = createModeInventory();
  const record = { identity: 'tid:code', code: epc.slice(0, 20), tid: 'tid' };
  recordSuccessfulWrite(inventory, record, '0000', 'time');
  inventory.written.barcodeRows = [{ barcode: 'old' }];
  inventory.written.barcodeStatus = 'ready';
  recordSuccessfulWrite(inventory, record, '0001', 'later');
  assert.equal(inventory.written.tags.length, 1);
  assert.equal(inventory.written.tags[0].epc, `${epc.slice(0, 20)}0001`);
  assert.equal(inventory.written.tags[0].authorization, '0001');
  assert.deepEqual(inventory.written.barcodeRows, [{ barcode: 'old' }]);
  assert.equal(inventory.written.barcodeStatus, 'ready');
  recordSuccessfulWrite(inventory, { ...record, identity: 'tid:other', code: 'ABCDEF0123456789ABCD' }, '0001');
  assert.equal(inventory.written.tags.length, 2);
  assert.deepEqual(inventory.written.barcodeRows, []);
  assert.equal(inventory.written.barcodeStatus, 'loading');
  recordSuccessfulWrite(inventory, { ...record, identity: 'invalid', code: 'invalid' }, '01');
  assert.equal(inventory.written.barcodeStatus, 'loading');
  inventory.written.barcodeStatus = 'ready';
  recordSuccessfulWrite(inventory, { ...record, identity: 'invalid', code: 'invalid' }, '01');
  assert.equal(inventory.written.barcodeStatus, 'ready');
  clearModeInventory(inventory, 'written');
  assert.deepEqual(inventory.written.tags, []);
  assert.equal(inventory.readOnly.hasScanned, false);
});
