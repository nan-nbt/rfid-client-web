function createModeState() {
  return { tags: [], hasScanned: false, barcodeRows: [], barcodeStatus: 'idle', barcodeLookupSignature: '' };
}

export function createModeInventory() {
  return { readOnly: createModeState(), written: createModeState() };
}

export function recordReadOnlyInventory(inventory, tags, scannedAt = new Date().toISOString()) {
  const previousCodes = barcodeCodesForMode(inventory, 'readOnly').join(',');
  inventory.readOnly.tags = tags.map((tag) => ({ ...tag, scannedAt }));
  inventory.readOnly.hasScanned = true;
  const currentCodes = barcodeCodesForMode(inventory, 'readOnly').join(',');
  if (previousCodes !== currentCodes) {
    inventory.readOnly.barcodeRows = [];
    inventory.readOnly.barcodeStatus = currentCodes ? 'loading' : 'empty';
  } else if (!currentCodes) {
    inventory.readOnly.barcodeStatus = 'empty';
  }
}

export function recordSuccessfulWrite(inventory, record, targetSuffix, scannedAt = record.scannedAt ?? new Date().toISOString()) {
  const writtenTag = {
    ...record,
    epc: `${record.code}${targetSuffix}`,
    authorization: targetSuffix,
    scannedAt
  };
  const previousCodes = barcodeCodesForMode(inventory, 'written').join(',');
  const existingIndex = inventory.written.tags.findIndex((tag) => tag.identity === record.identity);
  if (existingIndex < 0) inventory.written.tags.push(writtenTag);
  else inventory.written.tags.splice(existingIndex, 1, writtenTag);
  inventory.written.hasScanned = true;
  const currentCodes = barcodeCodesForMode(inventory, 'written').join(',');
  if (previousCodes !== currentCodes) {
    inventory.written.barcodeRows = [];
    inventory.written.barcodeStatus = currentCodes ? 'loading' : 'empty';
  }
}

export function barcodeCodesForMode(inventory, mode) {
  const key = mode === 'read-only' ? 'readOnly' : mode;
  return [...new Set(inventory[key].tags
    .map((tag) => typeof tag?.epc === 'string' ? tag.epc.replace(/\s/g, '').toUpperCase() : '')
    .filter((epc) => /^[0-9A-F]{24}$/.test(epc))
    .map((epc) => epc.slice(0, 20)))]
    .sort();
}

export function shouldLookupBarcodes(inventory, currentCodes) {
  if (!inventory.hasScanned || !currentCodes.length) return false;
  return currentCodes.join(',') !== inventory.barcodeLookupSignature || inventory.barcodeStatus === 'idle';
}

export function markBarcodeLookupStarted(inventory, codes) {
  inventory.barcodeLookupSignature = codes.join(',');
  inventory.barcodeStatus = 'loading';
}

export function clearModeInventory(inventory, mode) {
  Object.assign(inventory[mode], createModeState());
}
