import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoTagsTransitionTracker, recordContinuousInventory } from '../js/features/no-tags-activity.js';

test('empty transition tracker records only entry into each continuous empty stretch', () => {
  const tracker = createNoTagsTransitionTracker();
  const entries = [];
  const record = (entry) => entries.push(entry);
  assert.equal(tracker.record(0, record), true);
  assert.equal(tracker.record(0, record), false);
  tracker.record(1, record);
  assert.equal(tracker.record(0, record), true);
  assert.equal(entries.length, 2);
});

test('unknown counts and explicit continuous polls reset or bypass transition suppression', () => {
  const tracker = createNoTagsTransitionTracker();
  const entries = [];
  const record = (entry) => entries.push(entry);
  tracker.record(0, record);
  assert.equal(recordContinuousInventory(tracker, 0, record, 'Reminder'), true);
  assert.equal(entries.at(-1).detail, 'Reminder');
  tracker.record(-1, record);
  assert.equal(tracker.record(0, record), true);
  tracker.reset();
  assert.equal(tracker.record(0, record), true);
});
