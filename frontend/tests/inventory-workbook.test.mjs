import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventoryWorkbook } from '../js/features/inventory-workbook.js';

function zipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = new Map();
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const size = view.getUint32(offset + 18, true);
    const nameStart = offset + 30;
    const name = new TextDecoder().decode(bytes.subarray(nameStart, nameStart + nameLength));
    const dataStart = nameStart + nameLength + extraLength;
    entries.set(name, new TextDecoder().decode(bytes.subarray(dataStart, dataStart + size)));
    offset = dataStart + size;
  }
  return entries;
}

test('inventory workbook creates a ZIP package with escaped worksheet values and multiple columns', () => {
  const workbook = createInventoryWorkbook([{ name: 'A&B', headers: ['Barcode', 'Value'], rows: [['<id>', 'quoted "text"']] }]);
  assert.ok(workbook instanceof Uint8Array);
  const entries = zipEntries(workbook);
  assert.equal(entries.size, 5);
  assert.match(entries.get('xl/workbook.xml'), /name="A&amp;B"/);
  assert.match(entries.get('xl/worksheets/sheet1.xml'), /&lt;id&gt;/);
  assert.match(entries.get('xl/worksheets/sheet1.xml'), /B2/);
  assert.match(entries.get('xl/worksheets/sheet1.xml'), /quoted &quot;text&quot;/);
});
