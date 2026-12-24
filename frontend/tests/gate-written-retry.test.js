import test from 'node:test';
import assert from 'node:assert/strict';
import { createRfidResponseError } from '../js/features/rfid-write-failure.js';
import { performAuthorizationWrite, processWrittenInventory, scheduleNextWrittenPoll } from '../js/features/gate-written-scan.js';

const record = {
  identity: 'E200:12345678901234567890',
  tid: 'E200',
  epc: '12345678901234567890ABCD',
  code: '12345678901234567890',
  authorization: 'ABCD'
};

function processOptions(writeTag, isRunning, wasWritten = () => false) {
  return {
    isRunning: () => isRunning.value,
    targetSuffix: '0010',
    toRecord: () => record,
    wasWritten,
    hasUsableTid: (tag) => Boolean(tag.tid),
    onUnselectable() {},
    writeTag
  };
}

async function nextPoll(scheduler) {
  const scheduled = scheduler.take();
  assert.equal(typeof scheduled, 'function');
  await scheduled();
}

function createPollScheduler() {
  let pending = null;
  return {
    schedule(callback) { pending = callback; },
    take() {
      const callback = pending;
      pending = null;
      return callback;
    }
  };
}

test('a confirmed rejection keeps Written polling active and retries the tag on the next inventory poll', async () => {
  let running = { value: true };
  let writeAttempts = 0;
  let recordedWrites = 0;
  const written = new Set();
  const request = async (_method, operation) => {
    if (operation === 'write' && ++writeAttempts === 1) {
      throw createRfidResponseError({ status: 422 }, { success: false, message: 'Reader rejected write.' });
    }
  };
  const writeTag = (tag, suffix) => performAuthorizationWrite({
    request,
    connectionId: 'connection-1',
    record: tag,
    targetSuffix: suffix,
    stopReading: () => { running.value = false; },
    recordActivity() {},
    onSuccess: () => {
      recordedWrites += 1;
      written.add(`${tag.identity}:${tag.epc}:${suffix}`);
    }
  });
  const options = processOptions(writeTag, running, (tag, suffix) => written.has(`${tag.identity}:${tag.epc}:${suffix}`));
  const scheduler = createPollScheduler();
  const poll = () => processWrittenInventory([record], options);

  await poll();
  scheduleNextWrittenPoll({ isRunning: () => running.value, schedule: scheduler.schedule, poll });
  assert.equal(running.value, true);
  assert.equal(writeAttempts, 1);
  assert.equal(recordedWrites, 0);

  await nextPoll(scheduler);
  assert.equal(writeAttempts, 2);
  assert.equal(recordedWrites, 1);
});

test('an ambiguous write stops Written polling and cannot be replayed on another poll', async () => {
  const running = { value: true };
  let writeAttempts = 0;
  const request = async (_method, operation) => {
    if (operation === 'write') {
      writeAttempts += 1;
      throw new Error('Network connection lost.');
    }
  };
  const writeTag = (tag, suffix) => performAuthorizationWrite({
    request,
    connectionId: 'connection-1',
    record: tag,
    targetSuffix: suffix,
    stopReading: () => { running.value = false; },
    recordActivity() {},
    onSuccess() {}
  });
  const options = processOptions(writeTag, running);
  const scheduler = createPollScheduler();
  const poll = () => processWrittenInventory([record], options);

  await poll();
  scheduleNextWrittenPoll({ isRunning: () => running.value, schedule: scheduler.schedule, poll });
  assert.equal(running.value, false);
  assert.equal(writeAttempts, 1);

  const scheduled = scheduler.take();
  assert.equal(scheduled, null);
  await poll();
  assert.equal(writeAttempts, 1);
});
