export function createNoTagsTransitionTracker() {
  let previousCount = null;

  return {
    record(tagCount, recordActivity, message = 'No tags detected in range.', { everyEmpty = false } = {}) {
      const count = Number.isFinite(tagCount) && tagCount >= 0 ? tagCount : null;
      if (count === null) {
        this.observeUnknown();
        return false;
      }

      const enteredEmptyState = count === 0 && previousCount !== 0;
      const shouldLog = count === 0 && (everyEmpty || enteredEmptyState);
      previousCount = count;
      if (shouldLog) recordActivity({ kind: 'INFO', detail: message });
      return shouldLog;
    },
    observeUnknown() {
      previousCount = null;
    },
    reset() {
      previousCount = null;
    }
  };
}

export function recordContinuousInventory(tracker, tagCount, recordActivity, message) {
  return tracker.record(tagCount, recordActivity, message, { everyEmpty: true });
}
