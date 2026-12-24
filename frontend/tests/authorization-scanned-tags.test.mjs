import test from 'node:test';
import assert from 'node:assert/strict';
import { createScannedTagsSheet, tagParts } from '../js/features/authorization-scanned-tags.js';

test('tag parts normalize EPC and TID and reject an invalid EPC', () => {
  const parts = tagParts({ epc: '0123456789abcdef01230001', tid: ' aa bb ', scannedAt: 'now' });
  assert.deepEqual(parts, { tid: 'AABB', epc: '0123456789ABCDEF01230001', code: '0123456789ABCDEF0123', authorization: '0001', identity: 'AABB:0123456789ABCDEF0123', scannedAt: 'now' });
  assert.equal(tagParts({ epc: 'bad' }), null);
});

test('scanned tags sheet translates columns and substitutes an empty TID', () => {
  const calls = [];
  const sheet = createScannedTagsSheet([{ tid: '', code: 'rfid', authorization: '0001', scannedAt: 'now' }], (key) => { calls.push(key); return key; });
  assert.equal(sheet.name, 'Scanned tags');
  assert.deepEqual(sheet.rows, [['—', 'rfid', '0001', 'now']]);
  assert.equal(calls.length, 4);
});
