import assert from 'node:assert/strict';
import test from 'node:test';
import {
  barcodeCodesForMode,
  clearModeInventory,
  createModeInventory,
  markBarcodeLookupStarted,
  recordReadOnlyInventory,
  recordSuccessfulWrite,
  shouldLookupBarcodes
} from './gate-inventory-state.js';

const scannedTag = (tid, epc) => ({
  tid,
  epc,
  code: epc.slice(0, 20),
  authorization: epc.slice(-4),
  identity: `${tid}:${epc.slice(0, 20)}`
});

test('Read Only inventory replaces only its temporary tags', () => {
  const inventory = createModeInventory();
  const readOnlyTag = scannedTag('E2000017221101441890ABCD', '0123456789ABCDEF01230000');
  const writtenTag = scannedTag('E2000017221101441890ABCE', '0123456789ABCDEF01230010');

  recordSuccessfulWrite(inventory, writtenTag, '0010');
  recordReadOnlyInventory(inventory, [readOnlyTag]);
  recordReadOnlyInventory(inventory, []);

  assert.deepEqual(inventory.readOnly.tags, []);
  assert.deepEqual(inventory.written.tags.map((tag) => tag.tid), [writtenTag.tid]);
});

test('barcode lookup codes are valid, unique RFID codes derived from EPC values', () => {
  const inventory = createModeInventory();
  inventory.readOnly.tags = [
    { epc: '0123456789abcdef01230000' },
    { epc: 'INVALID' },
    { epc: '0123456789ABCDEF01230010' }
  ];

  assert.deepEqual(barcodeCodesForMode(inventory, 'read-only'), ['0123456789ABCDEF0123']);
});

test('repeated Read Only scans preserve barcode rows when RFID codes have not changed', () => {
  const inventory = createModeInventory();
  const tag = scannedTag('E2000017221101441890ABCD', '0123456789ABCDEF01230000');
  inventory.readOnly.tags = [tag];
  inventory.readOnly.hasScanned = true;
  inventory.readOnly.barcodeRows = [{ barcode: 'BAR-1' }];
  inventory.readOnly.barcodeStatus = 'loaded';
  markBarcodeLookupStarted(inventory.readOnly, ['0123456789ABCDEF0123']);

  recordReadOnlyInventory(inventory, [tag]);

  assert.deepEqual(inventory.readOnly.barcodeRows, [{ barcode: 'BAR-1' }]);
});

test('successful write of an already-listed RFID code preserves its barcode rows', () => {
  const inventory = createModeInventory();
  const tag = scannedTag('E2000017221101441890ABCD', '0123456789ABCDEF01230000');
  inventory.written.tags = [tag];
  inventory.written.barcodeRows = [{ barcode: 'BAR-1' }];
  inventory.written.barcodeStatus = 'loaded';
  markBarcodeLookupStarted(inventory.written, ['0123456789ABCDEF0123']);

  recordSuccessfulWrite(inventory, tag, '0010');

  assert.deepEqual(inventory.written.barcodeRows, [{ barcode: 'BAR-1' }]);
});

test('Read Only rescans the same RFID codes after its table is cleared', () => {
  const inventory = createModeInventory();
  const tag = scannedTag('E2000017221101441890ABCD', '0123456789ABCDEF01230000');
  const codes = ['0123456789ABCDEF0123'];

  recordReadOnlyInventory(inventory, [tag]);
  markBarcodeLookupStarted(inventory.readOnly, codes);
  inventory.readOnly.barcodeStatus = 'loaded';
  clearModeInventory(inventory, 'readOnly');
  recordReadOnlyInventory(inventory, [tag]);

  assert.equal(shouldLookupBarcodes(inventory.readOnly, codes), true);
});

test('barcode lookups wait for a scan and repeat when RFID codes change', () => {
  const inventory = { hasScanned: false, barcodeStatus: 'idle', barcodeLookupSignature: '' };
  const code = '0123456789ABCDEF0123';
  assert.equal(shouldLookupBarcodes(inventory, []), false);
  assert.equal(shouldLookupBarcodes(inventory, [code]), false);

  inventory.hasScanned = true;
  inventory.barcodeStatus = 'loaded';
  inventory.barcodeLookupSignature = code;
  assert.equal(shouldLookupBarcodes(inventory, [code]), false);
  assert.equal(shouldLookupBarcodes(inventory, ['0123456789ABCDEF0124']), true);
});

test('failed and empty barcode lookups do not continuously retry on every scan', () => {
  const code = '0123456789ABCDEF0123';
  assert.equal(shouldLookupBarcodes({ hasScanned: true, barcodeStatus: 'empty', barcodeLookupSignature: code }, [code]), false);
  assert.equal(shouldLookupBarcodes({ hasScanned: true, barcodeStatus: 'error', barcodeLookupSignature: code }, [code]), false);
  assert.equal(shouldLookupBarcodes({ hasScanned: true, barcodeStatus: 'idle', barcodeLookupSignature: code }, [code]), true);
});

test('Written inventory retains only successful writes and updates a tag after another successful write', () => {
  const inventory = createModeInventory();
  const tag = scannedTag('E2000017221101441890ABCD', '0123456789ABCDEF01230000');

  recordReadOnlyInventory(inventory, [tag]);
  recordSuccessfulWrite(inventory, tag, '0010');
  recordReadOnlyInventory(inventory, []);
  recordSuccessfulWrite(inventory, tag, '1010');

  assert.equal(inventory.written.tags.length, 1);
  assert.equal(inventory.written.tags[0].epc, '0123456789ABCDEF01231010');
  assert.equal(inventory.written.tags[0].authorization, '1010');
  assert.deepEqual(inventory.readOnly.tags, []);
});

test('clearing one mode removes its tags and barcode rows without clearing the other mode', () => {
  const inventory = createModeInventory();
  const readOnlyTag = scannedTag('E2000017221101441890ABCD', '0123456789ABCDEF01230000');
  const writtenTag = scannedTag('E2000017221101441890ABCE', '0123456789ABCDEF01230010');
  recordReadOnlyInventory(inventory, [readOnlyTag]);
  recordSuccessfulWrite(inventory, writtenTag, '0010');
  inventory.readOnly.barcodeRows = [{ barcode: 'READ-ONLY' }];
  inventory.written.barcodeRows = [{ barcode: 'WRITTEN' }];

  clearModeInventory(inventory, 'written');

  assert.deepEqual(inventory.written.tags, []);
  assert.deepEqual(inventory.written.barcodeRows, []);
  assert.deepEqual(inventory.readOnly.tags, [readOnlyTag]);
  assert.deepEqual(inventory.readOnly.barcodeRows, [{ barcode: 'READ-ONLY' }]);
});
