import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoTagsTransitionTracker, recordContinuousInventory } from '../js/features/no-tags-activity.js';

test('records one structured activity event when inventory enters the empty state', () => {
  const tracker = createNoTagsTransitionTracker();
  const events = [];
  const recordActivity = (event) => events.push(event);

  assert.equal(tracker.record(2, recordActivity, 'No tags in range.'), false);
  assert.equal(tracker.record(0, recordActivity, 'No tags in range.'), true);
  assert.equal(tracker.record(0, recordActivity, 'No tags in range.'), false);
  assert.deepEqual(events, [{ kind: 'INFO', detail: 'No tags in range.' }]);
});

test('records each continuous empty inventory poll and starts a new transition after unknown data', () => {
  const tracker = createNoTagsTransitionTracker();
  const events = [];
  const recordActivity = (event) => events.push(event);

  assert.equal(recordContinuousInventory(tracker, 0, recordActivity, 'Automatic scan found no tags.'), true);
  assert.equal(recordContinuousInventory(tracker, 0, recordActivity, 'Automatic scan found no tags.'), true);
  assert.equal(tracker.record(Number.NaN, recordActivity), false);
  assert.equal(tracker.record(0, recordActivity, 'Manual read found no tags.'), true);
  assert.deepEqual(events, [
    { kind: 'INFO', detail: 'Automatic scan found no tags.' },
    { kind: 'INFO', detail: 'Automatic scan found no tags.' },
    { kind: 'INFO', detail: 'Manual read found no tags.' }
  ]);
});
