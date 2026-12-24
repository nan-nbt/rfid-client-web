<script setup>
import { translate } from '../composables/use-language.js';
import { formatBarcodeCell } from '../features/barcode-display.js';
import { computed, onBeforeUnmount, reactive, watch } from 'vue';
import ActivityLog from './ActivityLog.vue';
import { createInventoryWorkbook } from '../features/inventory-workbook.js';
import { createNoTagsTransitionTracker, recordContinuousInventory } from '../features/no-tags-activity.js';
import { getInventoryTags } from '../features/inventory-response.js';
import { barcodeCodesForMode, clearModeInventory, createModeInventory, markBarcodeLookupStarted, recordReadOnlyInventory, recordSuccessfulWrite, shouldLookupBarcodes } from '../features/gate-inventory-state.js';

const props = defineProps({
  connectionId: { type: String, default: '' },
  readerSessionBusy: { type: Boolean, default: false },
  externalEpcWriteRevision: { type: Number, default: 0 },
  entries: { type: Array, required: true },
  request: { type: Function, required: true },
  recordActivity: { type: Function, required: true },
  clearLog: { type: Function, required: true }
});
const emit = defineEmits(['reader-busy', 'reader-auto-state']);

const gates = [
  { id: 'prohibited', label: 'All Prohibited' },
  { id: 'entrance', label: 'Entrance Gate' },
  { id: 'development', label: 'Development Center' },
  { id: 'sample', label: 'Sample Room' }
];

const barcodeColumns = [
  { key: 'barcode', label: 'Barcode' },
  { key: 'productionDate', label: 'Production Date' },
  { key: 'spec', label: 'Spec. No.' },
  { key: 'specVersion', label: 'Spec. Ver.' },

  { key: 'article', label: 'Article' },
  { key: 'size', label: 'Size' },
  { key: 'lr', label: 'L/R' },
  { key: 'scanTime', label: 'Scan Time' },
  { key: 'inOut', label: 'In/Out' },
  { key: 'stock', label: 'Stock' },
  { key: 'position', label: 'Position' },
  { key: 'inOutDate', label: 'In/Out Date' },
  { key: 'rfidCode', label: 'RFID Code' },
  { key: 'dem', label: 'DEM' }
];

const state = reactive({
  busy: false,
  running: false,
  mode: 'read-only',
  timer: null,
  gates: { prohibited: false, entrance: false, development: false, sample: false },
  inventoryByMode: createModeInventory(),
  barcodeRetryTimers: { readOnly: null, written: null },
  writtenSuffixByTag: new Map(),
  unselectableTagKeys: new Set()
});

const authorization = computed(() => gates.map((gate) => state.gates[gate.id] ? '1' : '0').join(''));
const activeInventory = computed(() => state.inventoryByMode[state.mode === 'read-only' ? 'readOnly' : 'written']);
const displayedTags = computed(() => activeInventory.value.tags.map((tag) => tagParts(tag)).filter(Boolean));
const scannedRfidCodes = computed(() => barcodeCodesForMode(state.inventoryByMode, state.mode));
const scannedRfidCodeSignature = computed(() => scannedRfidCodes.value.join(','));
const displayedBarcodeRows = computed(() => activeInventory.value.barcodeRows);
let barcodeRequestRevision = { readOnly: 0, written: 0 };
let activeScan = null;
const noTagsByMode = { readOnly: createNoTagsTransitionTracker(), written: createNoTagsTransitionTracker() };

watch(() => state.busy, (busy) => emit('reader-busy', busy), { immediate: true });
watch(() => state.running, (running) => emit('reader-auto-state', running), { immediate: true });
watch(() => props.externalEpcWriteRevision, () => state.writtenSuffixByTag.clear());

function tagParts(tag) {
  const epc = typeof tag?.epc === 'string' ? tag.epc.replace(/\s/g, '').toUpperCase() : '';
  if (!/^[0-9A-F]{24}$/.test(epc)) return null;
  const tid = typeof tag?.tid === 'string' ? tag.tid.replace(/\s/g, '').toUpperCase() : '';
  return { tid, epc, code: epc.slice(0, 20), authorization: epc.slice(-4), identity: `${tid}:${epc.slice(0, 20)}` };
}

function activeModeKey() {
  return state.mode === 'read-only' ? 'readOnly' : 'written';
}

async function loadBarcodeInformation(codes, modeKey = activeModeKey()) {
  const revision = ++barcodeRequestRevision[modeKey];
  const inventory = state.inventoryByMode[modeKey];
  if (!codes.length) {
    inventory.barcodeRows = [];
    inventory.barcodeStatus = inventory.hasScanned ? 'empty' : 'idle';
    return;
  }

  markBarcodeLookupStarted(inventory, codes);
  try {
    const result = await props.request('GET', 'barcode-information', { rfidCode: codes });
    if (revision !== barcodeRequestRevision[modeKey]) return;
    inventory.barcodeRows = Array.isArray(result.data) ? result.data : [];
    inventory.barcodeStatus = inventory.barcodeRows.length ? 'loaded' : 'empty';
  } catch (error) {
    if (revision !== barcodeRequestRevision[modeKey]) return;
    inventory.barcodeRows = [];
    inventory.barcodeStatus = 'error';
    state.barcodeRetryTimers[modeKey] = setTimeout(() => {
      if (revision === barcodeRequestRevision[modeKey]) void loadBarcodeInformation(codes, modeKey);
    }, 5000);
    props.recordActivity({ kind: 'CLIENT', detail: `Barcode information lookup failed: ${error.message}`, success: false });
  }
}

watch([scannedRfidCodeSignature, () => activeInventory.value.hasScanned, () => activeInventory.value.barcodeStatus, () => state.mode], ([signature, hasScanned, barcodeStatus, mode]) => {
  const modeKey = mode === 'read-only' ? 'readOnly' : 'written';
  const inventory = state.inventoryByMode[modeKey];
  const codes = signature ? signature.split(',') : [];
  if (!shouldLookupBarcodes(inventory, codes)) return;
  if (state.barcodeRetryTimers[modeKey]) clearTimeout(state.barcodeRetryTimers[modeKey]);
  state.barcodeRetryTimers[modeKey] = null;
  void loadBarcodeInformation(codes, modeKey);
});

function stopReading() {
  state.running = false;
  clearTimeout(state.timer);
  state.timer = null;
}

async function prepareReaderDisconnect() {
  stopReading();
  if (activeScan) await activeScan;
}

async function writeAuthorization(record, targetSuffix) {
  let selected = false;
  let completed = false;

  try {
    await props.request('POST', 'mask', {
      connectionId: props.connectionId,
      bank: 2,
      startAddress: 0,
      data: record.tid
    });
    selected = true;

    await props.request('POST', 'write', {
      connectionId: props.connectionId,
      epcCode: `${record.code}${targetSuffix}`
    });
    state.writtenSuffixByTag.set(`${record.identity}:${record.epc}`, targetSuffix);
    recordSuccessfulWrite(state.inventoryByMode, record, targetSuffix);
    props.recordActivity({ kind: 'SUCCESS', detail: `Authorization ${targetSuffix} written to tag TID ${record.tid} · RFID Code ${record.code}`, success: true });
    completed = true;
  } catch (error) {
    stopReading();
    const detail = selected
      ? `Stopped after write error for TID ${record.tid} · RFID Code ${record.code}: ${error.message}`
      : `Could not select tag TID ${record.tid} for authorization write: ${error.message}`;
    props.recordActivity({ kind: 'CLIENT', detail, success: false });
  } finally {
    if (selected) {
      try {
        await props.request('POST', 'unmask', { connectionId: props.connectionId, bank: 2 });
      } catch (error) {
        stopReading();
        props.recordActivity({ kind: 'CLIENT', detail: `Could not clear the TID selection for tag TID ${record.tid}: ${error.message}`, success: false });
        completed = false;
      }
    }
  }

  return completed;
}

async function scan() {
  if (!state.running || state.busy || !props.connectionId) return;
  state.busy = true;
  try {
    const result = await props.request('GET', 'inventory', { connectionId: props.connectionId });
    const tags = getInventoryTags(result);
    const modeKey = activeModeKey();
    const noTagsMessage = state.mode === 'read-only'
      ? 'Tag Authorization (Read Only): No tags returned by this inventory scan.'
      : 'Tag Authorization (Written): No tags returned by this inventory scan.';
    recordContinuousInventory(noTagsByMode[modeKey], tags.length, props.recordActivity, noTagsMessage);
    if (state.mode === 'read-only') recordReadOnlyInventory(state.inventoryByMode, tags);

    if (state.mode === 'written') {
      const targetSuffix = authorization.value;
      for (const tag of tags) {
        if (!state.running) break;
        const record = tagParts(tag);
        if (!record) continue;
        const writeKey = `${record.identity}:${record.epc}`;
        if (record.authorization === targetSuffix || state.writtenSuffixByTag.get(writeKey) === targetSuffix) continue;
        if (!/^(?:[0-9A-F]{2})+$/.test(record.tid)) {
          if (!state.unselectableTagKeys.has(record.identity)) {
            props.recordActivity({ kind: 'CLIENT', detail: `Skipped RFID Code ${record.code}: inventory did not return a usable TID for individual selection.`, success: false });
            state.unselectableTagKeys.add(record.identity);
          }
          continue;
        }

        // Selecting by TID allows tags with matching EPCs to be addressed independently.
        if (!await writeAuthorization(record, targetSuffix)) break;
      }
    }
  } catch (error) {
    noTagsByMode[activeModeKey()].observeUnknown();
    props.recordActivity({ kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    state.busy = false;
    if (state.running) state.timer = setTimeout(runScan, 800);
  }
}

function runScan() {
  if (!state.running || state.busy || !props.connectionId) return;
  const task = scan();
  activeScan = task;
  task.finally(() => {
    if (activeScan === task) activeScan = null;
  });
}

function startReading() {
  if (!props.connectionId || state.busy || state.running || props.readerSessionBusy) return;
  noTagsByMode[activeModeKey()].reset();
  state.running = true;
  runScan();
}

function downloadInventory() {
  const workbook = createInventoryWorkbook([
    {
      name: 'Scanned tags',
      headers: [translate('TID'), translate('RFID Code (20-hex)'), translate('Authorization (EPC last 4)')],
      rows: displayedTags.value.map((tag) => [tag.tid || '—', tag.code, tag.authorization])
    },
    {
      name: 'Barcode information',
      headers: barcodeColumns.map((column) => translate(column.label)),
      rows: displayedBarcodeRows.value.map((row) => barcodeColumns.map((column) => row[column.key] ?? ''))
    }
  ]);
  const url = URL.createObjectURL(new Blob([workbook], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `rfid-inventory-${new Date().toISOString().replace(/[:.]/g, '-')}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}

function clearInventoryTable() {
  const modeKey = activeModeKey();
  barcodeRequestRevision[modeKey]++;
  if (state.barcodeRetryTimers[modeKey]) clearTimeout(state.barcodeRetryTimers[modeKey]);
  state.barcodeRetryTimers[modeKey] = null;
  clearModeInventory(state.inventoryByMode, modeKey);
}

onBeforeUnmount(() => {
  barcodeRequestRevision.readOnly++;
  barcodeRequestRevision.written++;
  stopReading();
  for (const timer of Object.values(state.barcodeRetryTimers)) {
    if (timer) clearTimeout(timer);
  }
});
defineExpose({ prepareReaderDisconnect });
</script>

<template>
  <section class="gate-authorization-page">
    <div class="gate-authorization-grid">
      <section class="gate-controls card" aria-labelledby="gateControlsHeading">
        <div class="gate-card-title"><p class="eyebrow">{{ translate('GATE AUTHORIZATION') }}</p></div>
        <div class="gate-controls-heading">
          <h2 id="gateControlsHeading">{{ translate('Authorization switches') }}</h2>
          <p class="gate-card-description">{{ translate('Set the four gate permissions that make up the EPC authorization value.') }}</p>
        </div>
        <p class="gate-value"><span>{{ translate('Current EPC suffix') }}</span><strong>{{ authorization }}</strong></p>
        <label v-for="gate in gates" :key="gate.id" class="gate-switch-row">
          <span>{{ translate(gate.label) }}</span>
          <span class="gate-switch-state">{{ translate(state.gates[gate.id] ? 'Authorized · 1' : 'Unauthorized · 0') }}</span>
          <input v-model="state.gates[gate.id]" type="checkbox" role="switch" :aria-label="`${gate.label} authorization`" :disabled="state.running" />
        </label>
        <p class="panel-note"><span class="note-icon" aria-hidden="true">i</span> {{ translate('The suffix bits follow the switches from bottom to top in the reference image. Development Center only produces') }} <code>0010</code>.</p>
      </section>

      <section class="gate-tags card" aria-labelledby="gateTagsHeading">
        <div class="gate-card-title">
          <p class="eyebrow">{{ translate('RFID INVENTORY') }}</p>
          <span class="global-reader-status inventory-read-status" role="status" aria-live="polite">
            <span class="global-reader-status-dot" :data-state="state.running ? 'reading' : 'idle'" aria-hidden="true"></span>
            <span>{{ translate(state.running ? 'Scanning' : 'Idle') }}</span>
          </span>
        </div>
        <div class="gate-tags-toolbar">
          <div class="gate-inventory-heading">
            <div>
              <h2 id="gateTagsHeading">{{ translate('Scanned tags') }}</h2>
              <p class="gate-card-description">{{ translate('View each scanned RFID Code and its four-character EPC authorization value.') }}</p>
            </div>
          </div>
          <div class="mode-tabs" role="tablist" :aria-label="translate('Tag processing mode')">
            <button class="tab" :class="{ active: state.mode === 'read-only' }" type="button" role="tab" :aria-selected="state.mode === 'read-only'" :disabled="state.running || state.busy" @click="state.mode = 'read-only'">{{ translate('Read Only') }}</button>
            <button class="tab" :class="{ active: state.mode === 'written' }" type="button" role="tab" :aria-selected="state.mode === 'written'" :disabled="state.running || state.busy" @click="state.mode = 'written'">{{ translate('Written') }}</button>
          </div>
          <div class="gate-scan-actions">
            <span class="gate-count">Count: {{ activeInventory.tags.length }}</span>
            <button class="button button-quiet gate-download-button" type="button" :disabled="!activeInventory.tags.length && !activeInventory.barcodeRows.length" @click="downloadInventory">{{ translate('Export data') }}</button>
            <button class="button button-quiet" type="button" :disabled="!activeInventory.tags.length && !activeInventory.barcodeRows.length" @click="clearInventoryTable">{{ translate('Clear table') }}</button>
            <button class="button button-primary" type="button" :disabled="!props.connectionId || props.readerSessionBusy || (state.busy && !state.running)" @click="state.running ? stopReading() : startReading()">{{ translate(state.running ? 'Stop' : 'Start') }}</button>
          </div>
        </div>
        <div class="table-wrap gate-table-wrap">
          <table>
            <thead><tr><th>TID</th><th>{{ translate('RFID Code (20-hex)') }}</th><th>{{ translate('Authorization (EPC last 4)') }}</th></tr></thead>
            <tbody>
              <tr v-for="(tag, index) in displayedTags" :key="`${tag.epc}:${index}`">
                <td>{{ tag.tid || '—' }}</td><td>{{ tag.code }}</td><td>{{ tag.authorization }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="!displayedTags.length" class="gate-empty-state">{{ translate(activeInventory.hasScanned ? 'No valid 24-hex EPCs returned by this inventory scan.' : 'Start a scan to read tags.') }}</div>
        </div>
        <div class="panel-note gate-mode-note"><span class="note-icon" aria-hidden="true">i</span> {{ translate(state.mode === 'read-only' ? 'Read Only displays inventory and never writes EPC data.' : 'Written mode writes the current four-bit value when a scanned tag does not already have it.') }}</div>
        <section class="barcode-information" aria-labelledby="barcodeInformationHeading">
          <div class="barcode-information-heading">
            <div class="barcode-information-title">
              <h2 id="barcodeInformationHeading">{{ translate('Barcode information') }}</h2>
              <p class="gate-card-description">{{ translate('Matches scanned RFID codes to barcode records from Oracle.') }}</p>
            </div>
            <div class="gate-barcode-count" role="status" aria-live="polite">{{ translate('Record:') }} {{ displayedBarcodeRows.length }}</div>
          </div>
          <span v-for="column in barcodeColumns" :key="column.key" class="sr-only">{{ translate(column.label) }}</span>
          <div class="table-wrap gate-barcode-table-wrap" :class="{ 'has-rows': displayedBarcodeRows.length }" :aria-busy="activeInventory.barcodeStatus === 'loading'" :aria-label="translate('Barcode Information')">
            <table>
              <thead><tr><th v-for="column in barcodeColumns" :key="column.key" class="barcode-column">{{ translate(column.label) }}</th></tr></thead>
              <tbody>
                <tr v-for="(row, index) in displayedBarcodeRows" :key="`${row.barcode}:${row.rfidCode}:${index}`">
                  <td v-for="column in barcodeColumns" :key="column.key" class="barcode-column">{{ formatBarcodeCell(row[column.key]) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="activeInventory.barcodeStatus !== 'loaded'" class="gate-barcode-empty-state" :class="{ error: activeInventory.barcodeStatus === 'error' }" role="status" aria-live="polite">
              <span v-if="activeInventory.barcodeStatus === 'loading'" class="gate-barcode-loading-indicator">
                <span class="gate-barcode-loading-spinner" aria-hidden="true"></span>
                {{ translate('Loading barcode information…') }}
              </span>
              <template v-else>{{ activeInventory.barcodeStatus === 'error' ? translate('Barcode information lookup failed; retrying…') : activeInventory.barcodeStatus === 'empty' ? translate('No barcode information available.') : translate('Start a scan to read barcode information.') }}</template>
            </div>
          </div>
          <div class="panel-note gate-mode-note"><span class="note-icon" aria-hidden="true">i</span> {{ translate('Barcode details are retrieved from Oracle using RFID codes from the scanned tags.') }}</div>
        </section>
      </section>
    </div>
    <ActivityLog :entries="entries" @clear="clearLog" />
  </section>
</template>
