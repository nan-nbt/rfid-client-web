import test from 'node:test';
import assert from 'node:assert/strict';
import { getInventoryTags } from '../js/features/inventory-response.js';

test('inventory response returns tag data and rejects a missing tag list', () => {
  const tags = [{ epc: 'ABCD' }];
  assert.equal(getInventoryTags({ data: tags }), tags);
  assert.throws(() => getInventoryTags({ data: null }), /tag list/);
  assert.throws(() => getInventoryTags(null), /tag list/);
});
