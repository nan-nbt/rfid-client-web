import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../services/logger.mjs';

test('logger writes JSON records for each level with timestamp and fields', () => {
  const lines = [];
  const logger = createLogger((line) => lines.push(line));

  logger.info('ready', { port: 8080 });
  logger.warn('slow');
  logger.error('failed', { reason: 'offline' });

  const records = lines.map((line) => JSON.parse(line));
  assert.equal(records.length, 3);
  for (const record of records) assert.ok(!Number.isNaN(Date.parse(record.timestamp)));
  assert.deepEqual(records.map(({ level, message }) => [level, message]), [
    ['info', 'ready'], ['warn', 'slow'], ['error', 'failed']
  ]);
  assert.equal(records[0].port, 8080);
  assert.equal(records[1].port, undefined);
  assert.deepEqual(records[2], { timestamp: records[2].timestamp, level: 'error', message: 'failed', reason: 'offline' });
});

test('supplied fields cannot override core fields and errors are not serialized by default', () => {
  const lines = [];
  const logger = createLogger((line) => lines.push(line));
  const error = new Error('private detail');

  logger.info('original', { timestamp: 'forged', level: 'fatal', message: 'replaced', error });

  const record = JSON.parse(lines[0]);
  assert.equal(record.timestamp, new Date(record.timestamp).toISOString());
  assert.equal(record.level, 'info');
  assert.equal(record.message, 'original');
  assert.equal(record.error, undefined);
});
