import { shouldContinueAfterRfidWriteError } from './rfid-write-failure.js';

export async function performAuthorizationWrite({
  request,
  connectionId,
  record,
  targetSuffix,
  stopReading,
  recordActivity,
  onSuccess
}) {
  let selected = false;
  let writeStarted = false;
  let completed = false;

  try {
    await request('POST', 'mask', {
      connectionId,
      bank: 2,
      startAddress: 0,
      data: record.tid
    });
    selected = true;
    writeStarted = true;
    await request('POST', 'write', {
      connectionId,
      epcCode: `${record.code}${targetSuffix}`
    });
    onSuccess();
    completed = true;
  } catch (error) {
    const confirmedWriteFailure = writeStarted && shouldContinueAfterRfidWriteError(error);
    if (!confirmedWriteFailure) stopReading();
    const detail = !selected
      ? `Could not select tag TID ${record.tid} for authorization write: ${error.message}`
      : confirmedWriteFailure
        ? `Write rejected for TID ${record.tid} · RFID Code ${record.code}: ${error.message}`
        : `Stopped after ambiguous write error for TID ${record.tid} · RFID Code ${record.code}: ${error.message}`;
    recordActivity({ kind: 'CLIENT', detail, success: false });
  } finally {
    if (selected) {
      try {
        await request('POST', 'unmask', { connectionId, bank: 2 });
      } catch (error) {
        stopReading();
        recordActivity({ kind: 'CLIENT', detail: `Could not clear the TID selection for tag TID ${record.tid}: ${error.message}`, success: false });
        completed = false;
      }
    }
  }

  return completed;
}

export function scheduleNextWrittenPoll({ isRunning, schedule, poll }) {
  if (!isRunning()) return false;
  schedule(() => poll());
  return true;
}

export async function processWrittenInventory(tags, {
  isRunning,
  targetSuffix,
  toRecord,
  wasWritten,
  hasUsableTid,
  onUnselectable,
  onAlreadyAuthorized = () => {},
  writeTag
}) {
  for (const tag of tags) {
    if (!isRunning()) return false;
    const record = toRecord(tag);
    if (!record) continue;
    if (record.authorization === targetSuffix) {
      onAlreadyAuthorized(record, targetSuffix);
      continue;
    }
    if (wasWritten(record, targetSuffix)) continue;
    if (!hasUsableTid(record)) {
      onUnselectable(record);
      continue;
    }
    if (!await writeTag(record, targetSuffix)) return false;
  }

  return true;
}
