import assert from 'node:assert/strict';
import test from 'node:test';
import { tagParts } from '../js/features/authorization-scanned-tags.js';
import { createScannedTagsSheet } from '../js/features/authorization-scanned-tags.js';
import { createInventoryWorkbook } from '../js/features/inventory-workbook.js';

const timestamp = '2026-12-24T09:30:00.000Z';
const scannedTag = {
  tid: 'E2000017221101441890ABCD',
  epc: '0123456789ABCDEF01230001',
  scannedAt: timestamp
};

test('displayed tag data preserves the scan timestamp through the exported worksheet', () => {
  const displayedTag = tagParts(scannedTag);

  assert.equal(displayedTag.scannedAt, timestamp);

  const sheet = createScannedTagsSheet([displayedTag], (label) => label);
  assert.deepEqual(sheet.headers, ['TID', 'RFID Code (20-hex)', 'Authorization (EPC last 4)', 'Timestamp']);
  assert.deepEqual(sheet.rows, [[scannedTag.tid, scannedTag.epc.slice(0, 20), scannedTag.epc.slice(-4), timestamp]]);

  const workbook = new TextDecoder().decode(createInventoryWorkbook([sheet]));
  assert.match(workbook, /Timestamp/);
  assert.ok(workbook.includes(timestamp));
});
