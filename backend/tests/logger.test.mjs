import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../services/logger.mjs';

test('logger writes structured records and protects standard fields', () => {
  const lines = [];
  const logger = createLogger((line) => lines.push(line));
  logger.info('Connected', { reader: 'dev-reader', level: 'override', timestamp: 'bad', error: new Error('private') });
  const record = JSON.parse(lines[0]);
  assert.equal(record.level, 'info');
  assert.equal(record.message, 'Connected');
  assert.equal(record.reader, 'dev-reader');
  assert.notEqual(record.timestamp, 'bad');
  assert.equal('error' in record, false);
  logger.warn('Notice');
  logger.error('Failure');
  assert.deepEqual(lines.slice(1).map((line) => JSON.parse(line).level), ['warn', 'error']);
  logger.info('With fields', 'not-an-object');
  assert.equal(JSON.parse(lines[3]).message, 'With fields');
});
