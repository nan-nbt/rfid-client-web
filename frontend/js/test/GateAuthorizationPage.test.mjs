import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { language, translate } from '../composables/use-language.js';

const componentUrl = new URL('../components/GateAuthorizationPage.vue', import.meta.url);

test('renders an empty Barcode Information table below Scanned tags', async () => {
  const component = await readFile(componentUrl, 'utf8');
  const scannedTagsHeading = component.indexOf('<h2 id="gateTagsHeading">');
  const barcodeHeading = component.indexOf("translate('Barcode Information')");
  const barcodeTable = component.indexOf('<table>', barcodeHeading);
  const barcodeTableBody = component.indexOf('<tbody></tbody>', barcodeTable);
  const emptyState = component.indexOf("translate('No barcode information available.')", barcodeTableBody);

  assert.ok(barcodeHeading > scannedTagsHeading, 'the barcode section follows Scanned tags');
  assert.ok(barcodeTable > barcodeHeading, 'the barcode section contains a table');
  assert.ok(barcodeTableBody > barcodeTable, 'the barcode table starts without data rows');
  assert.ok(emptyState > barcodeTableBody, 'the empty table explains that no barcode information is available');
});

test('translates the Barcode Information table in all supported languages', async () => {
  await import('../composables/use-language.js');
  const originalLanguage = language.value;
  const expectedTranslations = {
    en: ['Barcode Information', 'Barcode', 'No barcode information available.'],
    id: ['Informasi Barcode', 'Kode Batang', 'Informasi barcode tidak tersedia.'],
    zh: ['条码信息', '条码', '暂无条码信息。']
  };

  try {
    for (const [code, expected] of Object.entries(expectedTranslations)) {
      language.value = code;
      assert.deepEqual(
        ['Barcode Information', 'Barcode', 'No barcode information available.'].map(translate),
        expected,
        `barcode labels should be translated for ${code}`
      );
    }
  } finally {
    language.value = originalLanguage;
  }
});
