import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../services/logger.mjs';

test('logger writes plain-text timestamp and message without JSON metadata', () => {
  const lines = [];
  const logger = createLogger((line) => lines.push(line));
  logger.info('Connected', { reader: 'dev-reader' });
  logger.warn('Notice');
  logger.error('Failure');
  logger.info('With fields', 'not-an-object');

  assert.equal(lines.length, 4);
  for (const line of lines) {
    assert.match(line, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z: /);
    assert.throws(() => JSON.parse(line));
  }
  assert.match(lines[0], /: Connected$/);
  assert.match(lines[1], /: Notice$/);
  assert.match(lines[2], /: Failure$/);
  assert.match(lines[3], /: With fields$/);
  assert.doesNotMatch(lines[0], /dev-reader/);
});
