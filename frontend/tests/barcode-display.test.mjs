import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBarcodeCell } from '../js/features/barcode-display.js';

test('barcode display uses a dash for empty values and preserves populated values', () => {
  for (const value of [null, undefined, '', '  ']) assert.equal(formatBarcodeCell(value), '—');
  assert.equal(formatBarcodeCell(0), 0);
  assert.equal(formatBarcodeCell(' B123 '), ' B123 ');
});
