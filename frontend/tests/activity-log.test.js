import test from 'node:test';
import assert from 'node:assert/strict';
import { createActivityEntry, appendActivityEntry } from '../js/features/activity-log.js';
import { isSuccessfulResponse, useApiClient } from '../js/composables/use-api-client.js';

test('creates normalized activity entries with stable, injectable metadata', () => {
  const date = new Date('2026-12-24T01:12:49.000Z');
  const entry = createActivityEntry({ kind: 'INFO', detail: 'Reader connected.', duration: 12, success: true }, {
    now: () => date, id: () => 'entry-1', locale: 'en-US'
  });
  assert.deepEqual(entry, {
    id: 'entry-1', time: date.toLocaleTimeString('en-US', { hour12: false }),
    kind: 'INFO', detail: 'Reader connected.', duration: '12 ms', success: true
  });
});

test('preserves supplied activity detail without trimming API-provided text', () => {
  assert.equal(createActivityEntry({ kind: 'INFO', detail: ' API detail with whitespace  ' }).detail, ' API detail with whitespace  ');
});

test('keeps activity entries newest-first and within the configured limit', () => {
  const entries = [{ id: 'old', time: '', kind: 'INFO', detail: 'old', duration: '', success: null }];
  const result = appendActivityEntry(entries, { id: 'new', time: '', kind: 'INFO', detail: 'new', duration: '', success: null }, 2);
  assert.deepEqual(result.map(({ id }) => id), ['new', 'old']);
  assert.deepEqual(appendActivityEntry(result, { id: 'latest', time: '', kind: 'INFO', detail: 'latest', duration: '', success: null }, 2).map(({ id }) => id), ['latest', 'new']);
});

test('normalizes invalid fields and rejects blank activity descriptions', () => {
  assert.throws(() => createActivityEntry({ kind: 'INFO', detail: '  ' }), /detail/);
  assert.throws(() => createActivityEntry({ kind: '', detail: 'hello' }), /kind/);
  assert.throws(() => createActivityEntry({ kind: 'INFO', detail: 'hello', success: 'yes' }), /success/);
});

test('classifies only successful HTTP responses with valid success payloads as successful', () => {
  assert.equal(isSuccessfulResponse({ ok: true }, { success: true }), true);
  assert.equal(isSuccessfulResponse({ ok: false }, { success: true }), false);
  assert.equal(isSuccessfulResponse({ ok: true }, { success: false }), false);
  assert.equal(isSuccessfulResponse({ ok: true }, null), false);
  assert.equal(isSuccessfulResponse({ ok: true }, 0), false);
  assert.equal(isSuccessfulResponse({ ok: true }, ''), false);
});

test('each API client records structured events in an isolated, clearable 150-entry latest-first log', () => {
  const first = useApiClient();
  const second = useApiClient();
  for (let index = 0; index < 151; index += 1) first.record({ kind: 'INFO', detail: `entry ${index}` });
  second.record({ kind: 'INFO', detail: 'other client' });
  assert.equal(first.entries.value.length, 150);
  assert.equal(first.entries.value[0].detail, 'entry 150');
  assert.equal(first.entries.value.at(-1).detail, 'entry 1');
  assert.equal(second.entries.value.length, 1);
  first.clearLog();
  assert.deepEqual(first.entries.value, []);
  assert.equal(second.entries.value.length, 1);
});
