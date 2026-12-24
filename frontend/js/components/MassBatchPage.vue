<script setup>
import { translate } from '../composables/use-language.js';
import { computed, onBeforeUnmount, reactive, watch } from 'vue';
import ActivityLog from './ActivityLog.vue';
import { createNoTagsTransitionTracker, recordContinuousInventory } from '../features/no-tags-activity.js';
import { getInventoryTags } from '../features/inventory-response.js';
import { shouldContinueAfterRfidWriteError } from '../features/rfid-write-failure.js';

const ZERO_EPC = '000000000000000000000000';
const DEFAULT_SCAN_CAPTION = 'Scan 0 · --:--:--';
const INITIAL_MASK_MESSAGE = 'No mask set. EPC uses byte address 4; TID and USER use byte address 0.';
const TAG_COLUMNS = ['epc', 'tid', 'ant', 'rssi', 'pc', 'user', 'sensor'];

const props = defineProps({
  connectionId: { type: String, default: '' },
  readerSessionBusy: { type: Boolean, default: false },
  request: { type: Function, required: true },
  entries: { type: Array, required: true },
  recordActivity: { type: Function, required: true },
  clearLog: { type: Function, required: true }
});

const emit = defineEmits(['reader-busy', 'reader-auto-state', 'epc-write']);

const state = reactive({
  auto: false,
  busy: false,
  timer: null,
  mask: null,
  mode: 'automatic',
  scanNumber: 0,
  initializedCount: 0,
  inventoryCount: 0,
  processedRecords: new Set(),
  skippedRecords: new Set(),
  tags: [],
  hasScanned: false,
  maskBank: '1',
  maskAddress: '4',
  maskData: '',
  maskStatus: INITIAL_MASK_MESSAGE,
  scanCaption: DEFAULT_SCAN_CAPTION
});

const canInteractManually = computed(() => Boolean(props.connectionId) && !state.busy && !state.auto && !props.readerSessionBusy);
const noTags = createNoTagsTransitionTracker();

watch(() => state.busy, (busy) => emit('reader-busy', busy), { immediate: true });
watch(() => state.auto, (automatic) => emit('reader-auto-state', automatic), { immediate: true });

function compactHex(value) {
  return typeof value === 'string' ? value.replace(/\s/g, '').toUpperCase() : '';
}

function readTagRecord(tag) {
  const tid = compactHex(tag?.tid);
  const epc = compactHex(tag?.epc);
  if (!tid || !/^(?:[0-9A-F]{2})+$/.test(tid)) return { reason: 'missing or invalid TID' };
  if (!epc || !/^(?:[0-9A-F]{2})+$/.test(epc)) return { reason: 'missing or invalid EPC', tid };
  return { tid, epc, key: `${tid}:${epc}` };
}

async function inventory(showInTable = false, { everyEmpty = false } = {}) {
  const result = await props.request('GET', 'inventory', { connectionId: props.connectionId });
  const tags = getInventoryTags(result);
  state.inventoryCount = tags.length;
  const noTagsMessage = showInTable
    ? 'Tag Initialization manual read: No tags matching the current inventory selection.'
    : 'Tag Initialization automatic scan: No tags returned by this inventory scan.';
  if (!showInTable) recordContinuousInventory(noTags, tags.length, props.recordActivity, noTagsMessage);
  else noTags.record(tags.length, props.recordActivity, noTagsMessage, { everyEmpty });
  if (showInTable) {
    state.tags = tags;
    state.hasScanned = true;
  }
  return tags;
}

async function clearMask(bank) {
  await props.request('POST', 'unmask', { connectionId: props.connectionId, bank });
  state.mask = null;
  state.maskStatus = INITIAL_MASK_MESSAGE;
}

async function initializeTag(record) {
  let selected = false;
  let writeStarted = false;
  try {
    await props.request('POST', 'mask', {
      connectionId: props.connectionId,
      bank: 2,
      startAddress: 0,
      data: record.tid
    });
    selected = true;
    state.mask = { bank: '2', data: record.tid };
    state.maskStatus = `Automatic TID selection · ${record.tid}`;
    writeStarted = true;
    await props.request('POST', 'write', { connectionId: props.connectionId, epcCode: ZERO_EPC });
    emit('epc-write');
    return true;
  } catch (error) {
    if (selected && writeStarted && !shouldContinueAfterRfidWriteError(error)) {
      stopAutomatic('Automatic initialization stopped after an ambiguous write error.');
    }
    props.recordActivity({ kind: 'CLIENT', detail: error.message, success: false });
    return false;
  }
}

function stopAutomatic(message = 'Automatic initialization stopped.') {
  state.auto = false;
  clearTimeout(state.timer);
  state.timer = null;
  if (message) props.recordActivity({ kind: 'INFO', detail: message });
}

async function prepareReaderDisconnect() {
  stopAutomatic('Automatic initialization stopped for reader disconnect.');
  while (state.busy) await new Promise((resolve) => setTimeout(resolve, 25));
}

async function automaticLoop() {
  if (!state.auto || state.busy || !props.connectionId) return;
  state.busy = true;

  try {
    const tags = await inventory();
    state.scanNumber += 1;
    state.scanCaption = `Scan ${state.scanNumber} · ${new Date().toLocaleTimeString([], { hour12: false })}`;
    const seenThisScan = new Set();

    for (const tag of tags) {
      if (!state.auto) break;
      const record = readTagRecord(tag);
      if (record.reason) {
        const skippedKey = `${record.tid || 'no-tid'}:${compactHex(tag?.epc)}`;
        if (!state.skippedRecords.has(skippedKey)) {
          state.skippedRecords.add(skippedKey);
          props.recordActivity({ kind: 'INFO', detail: `Skipped tag: ${record.reason}.` });
        }
        continue;
      }
      if (record.epc === ZERO_EPC || state.processedRecords.has(record.key) || seenThisScan.has(record.key)) continue;

      seenThisScan.add(record.key);
      if (await initializeTag(record)) {
        state.processedRecords.add(record.key);
        state.initializedCount += 1;
        props.recordActivity({ kind: 'SUCCESS', detail: `Initialized TID ${record.tid} · EPC ${ZERO_EPC}`, success: true });
      }
    }
  } catch (error) {
    noTags.observeUnknown();
    props.recordActivity({ kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    if (state.mask && props.connectionId) {
      try {
        await clearMask(2);
      } catch (error) {
        props.recordActivity({ kind: 'CLIENT', detail: `Could not clear automatic TID mask: ${error.message}`, success: false });
        stopAutomatic('Automatic initialization stopped because its TID mask could not be cleared.');
      }
    }

    state.busy = false;
    if (state.auto) state.timer = setTimeout(automaticLoop, 800);
  }
}

async function beginAutomatic() {
  if (!props.connectionId || state.busy || props.readerSessionBusy) return;
  clearTimeout(state.timer);
  state.timer = null;

  if (state.mask) {
    state.busy = true;
    try {
      await clearMask(state.mask.bank);
    } catch (error) {
      props.recordActivity({ kind: 'CLIENT', detail: error.message, success: false });
      state.busy = false;
      return;
    }
    state.busy = false;
  }

  if (props.readerSessionBusy) return;

  state.processedRecords.clear();
  state.skippedRecords.clear();
  noTags.reset();
  state.auto = true;
  props.recordActivity({ kind: 'INFO', detail: 'Automatic initialization started.' });
  automaticLoop();
}

function resetAutomaticProgress() {
  state.initializedCount = 0;
  state.inventoryCount = 0;
  state.scanNumber = 0;
  state.scanCaption = DEFAULT_SCAN_CAPTION;
}

async function runManual(action) {
  if (!canInteractManually.value) return;
  state.busy = true;
  try {
    await action();
  } catch (error) {
    noTags.observeUnknown();
    props.recordActivity({ kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    state.busy = false;
  }
}

async function readTags() {
  await runManual(() => inventory(true, { everyEmpty: true }));
}

function clearManualTable() {
  state.tags = [];
  state.hasScanned = false;
}

async function setMask() {
  const data = state.maskData.replace(/\s/g, '');
  const address = Number(state.maskAddress);
  if (!data || !/^(?:[0-9a-f]{2})+$/i.test(data)) {
    props.recordActivity({ kind: 'CLIENT', detail: 'Mask data must contain one or more complete hexadecimal bytes.', success: false });
    return;
  }
  if (!Number.isInteger(address) || address < 0) {
    props.recordActivity({ kind: 'CLIENT', detail: 'Start address must be a non-negative byte offset.', success: false });
    return;
  }

  await runManual(async () => {
    const result = await props.request('POST', 'mask', {
      connectionId: props.connectionId,
      bank: state.maskBank,
      startAddress: address,
      data
    });
    state.mask = { bank: state.maskBank, data: result?.data?.match_bytes || data };
    state.maskStatus = `Mask active · ${['', 'EPC', 'TID', 'USER'][state.maskBank]} bank · ${state.mask.data}`;
  });
}

async function removeMask() {
  const bank = state.mask?.bank || state.maskBank;
  await runManual(() => clearMask(bank));
}

async function writeEpc() {
  const epc = state.newEpc.replace(/\s/g, '').toUpperCase();
  if (!/^[0-9A-F]{24}$/.test(epc)) {
    props.recordActivity({ kind: 'CLIENT', detail: 'EPC must be exactly 24 hexadecimal characters (12 bytes).', success: false });
    return;
  }
  await runManual(async () => {
    await props.request('POST', 'write', { connectionId: props.connectionId, epcCode: epc });
    emit('epc-write');
  });
}

state.newEpc = '';

watch(() => props.connectionId, (connectionId) => {
  if (!connectionId) {
    state.mask = null;
    state.maskStatus = INITIAL_MASK_MESSAGE;
    if (state.auto) stopAutomatic('Automatic initialization stopped after disconnect.');
  }
});

onBeforeUnmount(() => {
  stopAutomatic('');
});

defineExpose({ stopAutomatic, prepareReaderDisconnect });
</script>

<template>
  <section class="connection-workspace">
    <section class="workspace card">
      <div class="workspace-header">
        <p class="eyebrow">{{ translate('TAG TOOLS') }}</p>
        <div class="mode-tabs" role="tablist" :aria-label="translate('Reader mode')">
          <button class="tab" :class="{ active: state.mode === 'automatic' }" type="button" role="tab" :aria-selected="state.mode === 'automatic'" aria-controls="automaticPanel" @click="state.mode = 'automatic'">{{ translate('Automatic') }}</button>
          <button class="tab" :class="{ active: state.mode === 'manual' }" type="button" role="tab" :aria-selected="state.mode === 'manual'" aria-controls="manualPanel" @click="state.mode = 'manual'">{{ translate('Manual') }}</button>
        </div>
        <div class="workflow-status-group">
          <span class="global-reader-status inventory-read-status" role="status" aria-live="polite">
            <span class="global-reader-status-dot" :data-state="state.auto ? 'reading' : 'idle'" aria-hidden="true"></span>
            <span>{{ translate(state.auto ? 'Scanning' : 'Idle') }}</span>
          </span>
        </div>
      </div>

      <section v-show="state.mode === 'automatic'" class="tab-panel" role="tabpanel" id="automaticPanel">
        <div class="auto-toolbar">
          <div class="mode-copy">
            <div><strong>{{ translate('Automatic EPC initialization') }}</strong><small>{{ translate('Writes a zero EPC to each eligible tag found.') }}</small></div>
          </div>
          <div class="auto-actions">
            <span class="gate-count">{{ translate('Count:') }} {{ state.inventoryCount }}</span>
            <button class="button button-secondary" type="button" :disabled="!state.initializedCount && !state.scanNumber" @click="resetAutomaticProgress">{{ translate('Reset counters') }}</button>
            <button class="button button-primary" type="button" :disabled="!connectionId || props.readerSessionBusy || (state.busy && !state.auto)" @click="state.auto ? stopAutomatic() : beginAutomatic()">{{ translate(state.auto ? 'Stop' : 'Start') }}</button>
          </div>
        </div>
        <div class="count-panel">
          <div class="count-label">{{ translate('TAGS INITIALIZED THIS RUN') }}</div>
          <output class="count-value" aria-live="polite">{{ state.initializedCount }}</output>
          <div class="count-caption">{{ translate(state.scanCaption) }}</div>
        </div>
        <div class="panel-note"><span class="note-icon" aria-hidden="true">i</span> {{ translate('Each eligible TID+EPC record is counted after the API confirms its write. Tags already set to 24 zeros are skipped.') }}</div>
      </section>

      <section v-show="state.mode === 'manual'" class="tab-panel" role="tabpanel" id="manualPanel">
        <div class="manual-heading">
          <h2 id="manualHeading">{{ translate('Manual tag operations') }}</h2>
          <p>{{ translate('Read inventory, write an EPC directly, or use a tag mask to target matching tags.') }}</p>
        </div>
        <div class="manual-actions">
          <label class="field epc-field"><div class="epc-label-row"><span>{{ translate('New EPC · 24 hex characters') }}</span><small class="epc-count" aria-live="polite">{{ state.newEpc.length }}/24</small></div><input v-model="state.newEpc" type="text" maxlength="24" placeholder="0092000000000000AAC50000" :disabled="!canInteractManually" /></label>
          <button class="button button-primary" type="button" :disabled="!canInteractManually" @click="writeEpc">{{ translate('Write EPC') }}</button>
        </div>
        <div class="mask-card">
          <div class="mask-title"><p class="eyebrow">{{ translate('TAG MASK') }}</p><strong>{{ translate('Tag selection mask') }}</strong><span>{{ translate('Filters inventory and limits write selection') }}</span></div>
          <div class="mask-controls">
            <label class="field bank-field"><span>{{ translate('Memory bank') }}</span><select v-model="state.maskBank" :disabled="!canInteractManually" @change="state.maskAddress = state.maskBank === '1' ? '4' : '0'"><option value="1">EPC</option><option value="2">TID</option><option value="3">USER</option></select></label>
            <label class="field address-field"><span>{{ translate('Start address · bytes') }}</span><input v-model="state.maskAddress" type="number" min="0" :disabled="!canInteractManually" /></label>
            <label class="field mask-data-field"><span>{{ translate('Match data · hex bytes') }}</span><input v-model="state.maskData" type="text" placeholder="0092" :disabled="!canInteractManually" /></label>
            <button class="button button-secondary" type="button" :disabled="!canInteractManually" @click="setMask">{{ translate('Set mask') }}</button>
            <button class="button button-quiet" type="button" :disabled="!connectionId || state.busy || state.auto" @click="removeMask">{{ translate('Clear mask') }}</button>
          </div>
          <p class="help-text">{{ translate(state.maskStatus) }}</p>
        </div>
        <div class="manual-table-toolbar">
          <span class="gate-count">{{ translate('Count:') }} {{ state.tags.length }}</span>
          <div class="manual-table-actions">
            <button class="button button-quiet" type="button" :disabled="!state.tags.length" @click="clearManualTable">{{ translate('Clear table') }}</button>
            <button class="button button-secondary" type="button" :disabled="!canInteractManually" @click="readTags">{{ translate('Read tags') }}</button>
          </div>
        </div>
        <div class="table-wrap manual-table-wrap">
          <table>
            <thead><tr><th v-for="column in TAG_COLUMNS" :key="column">{{ column.toUpperCase() }}</th></tr></thead>
            <tbody>
              <tr v-for="(tag, index) in state.tags" :key="`${tag?.tid || ''}:${tag?.epc || ''}:${index}`">
                <td v-for="column in TAG_COLUMNS" :key="column">{{ tag?.[column] ?? '' }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="!state.tags.length" class="manual-empty-state">{{ translate(state.hasScanned ? 'No tags returned by this inventory scan.' : 'No inventory results yet. Select Read tags to scan.') }}</div>
        </div>
        <div class="panel-note"><span class="note-icon" aria-hidden="true">i</span> {{ translate('EPC values must contain exactly 24 hexadecimal characters (12 bytes). A write replaces the selected tag’s EPC.') }}</div>
      </section>
    </section>

    <ActivityLog :entries="entries" @clear="clearLog" />
  </section>
</template>
