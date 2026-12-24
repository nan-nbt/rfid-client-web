import test from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage, translate, language } from '../js/composables/use-language.js';

test('language selection updates translations, document language, and persistent value', () => {
  const originalDocument = globalThis.document;
  const originalStorage = globalThis.localStorage;
  const stored = new Map();
  globalThis.document = { documentElement: { lang: '' } };
  globalThis.localStorage = { setItem: (key, value) => stored.set(key, value) };
  try {
    setLanguage('id');
    assert.equal(language.value, 'id');
    assert.equal(document.documentElement.lang, 'id');
    assert.equal(stored.get('rfid-client-language'), 'id');
    assert.equal(translate('Welcome back'), 'Selamat datang kembali');
    assert.equal(translate('Unknown key'), 'Unknown key');
    setLanguage('zh');
    assert.equal(document.documentElement.lang, 'zh-CN');
    assert.equal(translate('Unknown key'), 'Unknown key');
    setLanguage('unsupported');
    assert.equal(language.value, 'en');
  } finally { globalThis.document = originalDocument; globalThis.localStorage = originalStorage; }
});

test('language selection remains available when browser storage throws', () => {
  const originalDocument = globalThis.document;
  const originalStorage = globalThis.localStorage;
  globalThis.document = { documentElement: { lang: '' } };
  globalThis.localStorage = { setItem() { throw new Error('blocked'); } };
  try { setLanguage('id'); assert.equal(language.value, 'id'); } finally { globalThis.document = originalDocument; globalThis.localStorage = originalStorage; }
});
