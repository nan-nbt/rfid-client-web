import test from 'node:test';
import assert from 'node:assert/strict';
import { performAuthorizationWrite, processWrittenInventory, scheduleNextWrittenPoll } from '../js/features/authorization-written-scan.js';

const record = { tid: 'AABB', code: '0123456789ABCDEF0123' };

test('authorization write masks, writes, reports success, and clears the mask', async () => {
  const calls = [];
  const result = await performAuthorizationWrite({
    request: async (...args) => calls.push(args), connectionId: 'c1', record, targetSuffix: '0001',
    stopReading: () => calls.push('stop'), recordActivity: (entry) => calls.push(entry), onSuccess: () => calls.push('success')
  });
  assert.equal(result, true);
  assert.equal(calls[0][1], 'mask');
  assert.equal(calls[1][2].epcCode, `${record.code}0001`);
  assert.deepEqual(calls.slice(-2), ['success', ['POST', 'unmask', { connectionId: 'c1', bank: 2 }]]);
});

test('authorization write stops after ambiguous errors but continues following confirmed rejection', async () => {
  let stopped = 0;
  const base = { connectionId: 'c1', record, targetSuffix: '0001', stopReading: () => { stopped += 1; }, recordActivity() {}, onSuccess() {} };
  const ambiguous = await performAuthorizationWrite({ ...base, request: async (_method, operation) => { if (operation === 'write') throw new Error('timeout'); } });
  assert.equal(ambiguous, false);
  assert.equal(stopped, 1);
  const rejected = await performAuthorizationWrite({ ...base, request: async (_method, operation) => { if (operation === 'write') { const error = new Error('rejected'); error.confirmedFailure = true; throw error; } } });
  assert.equal(rejected, false);
  assert.equal(stopped, 1);
});

test('written inventory skips completed or invalid tags and schedules only while running', async () => {
  const scheduled = [];
  assert.equal(scheduleNextWrittenPoll({ isRunning: () => true, schedule: (fn) => scheduled.push(fn), poll() {} }), true);
  assert.equal(scheduleNextWrittenPoll({ isRunning: () => false, schedule() {}, poll() {} }), false);
  const actions = [];
  const completed = await processWrittenInventory([1, 2, 3], {
    isRunning: () => true, targetSuffix: '0001', toRecord: (tag) => tag === 3 ? null : { id: tag, authorization: tag === 1 ? '0001' : '', tid: 'AA' },
    wasWritten: (value) => value.id === 2 && value.tid === 'DONE', hasUsableTid: () => true, onUnselectable() {}, onAlreadyAuthorized: (value) => actions.push(`already-${value.id}`),
    writeTag: async (value) => { actions.push(`write-${value.id}`); return true; }
  });
  assert.equal(completed, true);
  assert.deepEqual(actions, ['already-1', 'write-2']);
  let checked = 0;
  const stopped = await processWrittenInventory([1, 2], {
    isRunning: () => checked++ < 2, targetSuffix: '0001', toRecord: (tag) => ({ id: tag }), wasWritten: () => false,
    hasUsableTid: () => true, onUnselectable() {}, writeTag: async () => false
  });
  assert.equal(stopped, false);
  const missingTid = await processWrittenInventory([1], {
    isRunning: () => true, targetSuffix: '0001', toRecord: (id) => ({ id }), wasWritten: () => false,
    hasUsableTid: () => false, onUnselectable: (value) => actions.push(`unselectable-${value.id}`), writeTag: async () => assert.fail('must not write without a usable TID')
  });
  assert.equal(missingTid, true);
  assert.equal(actions.at(-1), 'unselectable-1');
  const rejected = await processWrittenInventory([1, 2], {
    isRunning: () => true, targetSuffix: '0001', toRecord: (id) => ({ id }), wasWritten: () => false,
    hasUsableTid: () => true, onUnselectable() {}, writeTag: async () => false
  });
  assert.equal(rejected, false);
});

test('authorization write cleans the TID mask and stops on mask cleanup failure', async () => {
  const calls = [];
  let stopped = 0;
  const completed = await performAuthorizationWrite({
    request: async (_method, operation) => { calls.push(operation); if (operation === 'unmask') throw new Error('cleanup failed'); },
    connectionId: 'c1', record, targetSuffix: '0001', stopReading: () => { stopped += 1; }, recordActivity: (entry) => calls.push(entry.detail), onSuccess() {}
  });
  assert.equal(completed, false);
  assert.deepEqual(calls.slice(0, 2), ['mask', 'write']);
  assert.equal(stopped, 1);
  assert.match(calls.at(-1), /Could not clear the TID selection/);
});

test('authorization write stops after a failed tag mask before writing', async () => {
  const calls = [];
  let stopped = 0;
  const completed = await performAuthorizationWrite({
    request: async (_method, operation) => { calls.push(operation); throw new Error('selection failed'); },
    connectionId: 'c1', record, targetSuffix: '0001', stopReading: () => { stopped += 1; }, recordActivity: (entry) => calls.push(entry.detail), onSuccess() {}
  });
  assert.equal(completed, false);
  assert.deepEqual(calls, ['mask', 'Could not select tag TID AABB for authorization write: selection failed']);
  assert.equal(stopped, 1);
});
