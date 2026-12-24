const DEFAULT_MAX_ACTIVITY_ENTRIES = 150;

export function createActivityEntry({ kind, detail, duration = '', success = null }, {
  now = () => new Date(),
  id = createActivityId,
  locale
} = {}) {
  if (typeof kind !== 'string' || !kind.trim()) throw new TypeError('Activity entry kind must be a non-empty string.');
  if (typeof detail !== 'string' || !detail.trim()) throw new TypeError('Activity entry detail must be a non-empty string.');
  if (success !== null && typeof success !== 'boolean') throw new TypeError('Activity entry success must be true, false, or null.');

  const normalizedDuration = typeof duration === 'number' && Number.isFinite(duration)
    ? `${Math.round(duration)} ms`
    : typeof duration === 'string' ? duration : '';

  return {
    id: id(),
    time: now().toLocaleTimeString(locale, { hour12: false }),
    kind: kind.trim(),
    detail,
    duration: normalizedDuration,
    success
  };
}

export function appendActivityEntry(entries, entry, limit = DEFAULT_MAX_ACTIVITY_ENTRIES) {
  const maxEntries = Number.isInteger(limit) && limit > 0 ? limit : DEFAULT_MAX_ACTIVITY_ENTRIES;
  return [entry, ...entries].slice(0, maxEntries);
}

function createActivityId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}
