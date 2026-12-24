export function tagParts(tag) {
  const epc = typeof tag?.epc === 'string' ? tag.epc.replace(/\s/g, '').toUpperCase() : '';
  if (!/^[0-9A-F]{24}$/.test(epc)) return null;
  const tid = typeof tag?.tid === 'string' ? tag.tid.replace(/\s/g, '').toUpperCase() : '';
  return {
    tid,
    epc,
    code: epc.slice(0, 20),
        authorization: epc.slice(-4),
    identity: `${tid}:${epc.slice(0, 20)}`,
    scannedAt: tag.scannedAt
,
    scannedAt: tag.scannedAt
  };
}

export function createScannedTagsSheet(tags, translate) {
  return {
    name: 'Scanned tags',
    headers: [translate('TID'), translate('RFID Code (20-hex)'), translate('Authorization (EPC last 4)'), translate('Timestamp')],
    rows: tags.map((tag) => [tag.tid || '—', tag.code, tag.authorization, tag.scannedAt])
  };
}
