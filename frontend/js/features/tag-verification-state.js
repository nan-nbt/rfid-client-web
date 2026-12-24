import { getInventoryTags } from './inventory-response.js';

const EPC_PATTERN = /^[0-9A-F]{24}$/;
const RFID_CODE_PATTERN = /^[0-9A-F]{20}$/;

export function parseSingleTag(tags) {
  if (!Array.isArray(tags) || tags.length !== 1) return null;
  const tag = tags[0];
  const epc = compactHex(tag?.epc);
  if (!EPC_PATTERN.test(epc)) return null;
  const tid = compactHex(tag?.tid);
  return {
    epc,
    rfidCode: epc.slice(0, 20),
    tid: /^(?:[0-9A-F]{2})+$/.test(tid) ? tid : ''
  };
}

export async function readAndLookupSingleTag(request, connectionId, barcode, { onBarcodeLookupStarted = () => {}, onBarcodeLookupCompleted = () => {}, onBarcodeLookupFailed = () => {}, onTagRead = () => {} } = {}) {
  onBarcodeLookupStarted();
  let rows = [];
  let barcodeError = null;
  try {
    const lookupResult = await request('GET', 'barcode-information', { barcode });
    rows = Array.isArray(lookupResult.data) ? lookupResult.data : [];
    onBarcodeLookupCompleted(rows);
  } catch (error) {
    barcodeError = error;
    try { onBarcodeLookupFailed(error); } catch { /* Continue to the one inventory request. */ }
  }

  let tags = [];
  let tag = null;
  let inventoryError = null;
  try {
    const inventoryResult = await request('GET', 'inventory', { connectionId });
    tags = getInventoryTags(inventoryResult);
    tag = parseSingleTag(tags);
    if (tags.length !== 1) onTagRead({ epcs: tags.map((record) => compactHex(record?.epc)).filter(Boolean) });
    else onTagRead(tag || { epc: compactHex(tags[0]?.epc) });
  } catch (error) {
    inventoryError = error;
  }
  return { tag, rows, tagCount: inventoryError ? null : tags.length, barcodeError, inventoryError };
}

export function findUniqueBarcodeRow(rows, barcode) {
  const exactBarcode = typeof barcode === 'string' ? barcode : '';
  if (!exactBarcode.trim() || !Array.isArray(rows)) return null;
  const matches = rows.filter((row) => row?.barcode === exactBarcode);
  return matches.length === 1 ? matches[0] : null;
}

export function findBarcodeRecord(rows, barcode) {
  const row = findUniqueBarcodeRow(rows, barcode);
  if (!row) return null;
  const rfidCode = compactHex(row.rfidCode);
  const dem = compactHex(row.dem);
  if (!RFID_CODE_PATTERN.test(rfidCode) || !/^[0-9A-F]{4}$/.test(dem)) return null;
  return { ...row, storedEpc: `${rfidCode}${dem}` };
}

export function compareEpcs(originalEpc, storedEpc) {
  return EPC_PATTERN.test(compactHex(originalEpc)) && EPC_PATTERN.test(compactHex(storedEpc))
    && compactHex(originalEpc) === compactHex(storedEpc);
}

function compactHex(value) {
  return typeof value === 'string' ? value.replace(/\s/g, '').toUpperCase() : '';
}
