export function formatBarcodeCell(value) {
  return value == null || (typeof value === 'string' && value.trim() === '') ? '—' : value;
}
