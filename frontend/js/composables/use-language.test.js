import assert from 'node:assert/strict';
import test from 'node:test';
import { language, translate } from './use-language.js';

test('translates Verification Tag overview guidance in every supported language', () => {
  const previousLanguage = language.value;
  const guidance = 'Scan a barcode, present one tag, and compare its EPC with Oracle RFID Code + DEM.';

  try {
    language.value = 'en';
    assert.equal(translate(guidance), guidance);

    language.value = 'id';
    assert.equal(translate(guidance), 'Pindai barcode, letakkan satu tag, dan bandingkan EPC-nya dengan RFID Code + DEM dari Oracle.');

    language.value = 'zh';
    assert.equal(translate(guidance), '扫描条码，放置一个标签，并将其 EPC 与 Oracle 的 RFID Code + DEM 进行比对。');
  } finally {
    language.value = previousLanguage;
  }
});
