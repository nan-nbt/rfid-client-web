import test from 'node:test';
import assert from 'node:assert/strict';
import { appendActivityEntry, createActivityEntry } from '../js/features/activity-log.js';

test('activity entries validate fields and normalize duration and text', () => {
  const entry = createActivityEntry({ kind: ' INFO ', detail: 'No tags', duration: 1.6, success: false }, {
    now: () => new Date('2024-01-01T12:00:00Z'), id: () => 'entry-1', locale: 'en-US'
  });
  assert.deepEqual(entry, { id: 'entry-1', time: new Date('2024-01-01T12:00:00Z').toLocaleTimeString('en-US', { hour12: false }), kind: 'INFO', detail: 'No tags', duration: '2 ms', success: false });
  assert.throws(() => createActivityEntry({ kind: ' ', detail: 'x' }), /kind/);
  assert.throws(() => createActivityEntry({ kind: 'INFO', detail: '' }), /detail/);
  assert.throws(() => createActivityEntry({ kind: 'INFO', detail: 'x', success: 'yes' }), /success/);
});

test('activity entries are prepended and limited to a positive maximum', () => {
  assert.deepEqual(appendActivityEntry([1, 2], 3, 2), [3, 1]);
  assert.equal(appendActivityEntry([1], 2, 0).length, 2);
  assert.equal(appendActivityEntry([1], 2, 1.5).length, 2);
});

test('activity entries use a fallback ID when secure browser UUID is unavailable', () => {
  const originalCrypto = globalThis.crypto;
  const originalNow = Date.now;
  const originalRandom = Math.random;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
  Date.now = () => 1234;
  Math.random = () => 0.5;
  try { assert.equal(createActivityEntry({ kind: 'INFO', detail: 'Fallback id' }).id, '1234-0.5'); }
  finally {
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: originalCrypto });
    Date.now = originalNow;
    Math.random = originalRandom;
  }
});
