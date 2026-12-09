<script setup>
import { computed, onBeforeUnmount, reactive, watch } from 'vue';
import ActivityLog from './ActivityLog.vue';
import ReaderSession from './ReaderSession.vue';

const SESSION_STORAGE_KEY = 'gate-authorization-reader-session';

const props = defineProps({
  active: { type: Boolean, default: false },
  entries: { type: Array, required: true },
  request: { type: Function, required: true },
  log: { type: Function, required: true },
  clearLog: { type: Function, required: true }
});
const emit = defineEmits(['connection-state']);

const gates = [
  { id: 'prohibited', label: 'All Prohibited' },
  { id: 'entrance', label: 'Entrance Gate' },
  { id: 'development', label: 'Development Center' },
  { id: 'sample', label: 'Sample Room' }
];

const state = reactive({
  connectionId: '',
  busy: false,
  sessionOperationBusy: false,
  running: false,
  mode: 'read-only',
  timer: null,
  gates: { prohibited: false, entrance: false, development: false, sample: false },
  tags: [],
  hasScanned: false,
  scanCount: 0,
  writtenSuffixByCode: new Map(),
  status: 'Connect a TCP reader to begin.'
});

const authorization = computed(() => gates.map((gate) => state.gates[gate.id] ? '1' : '0').join(''));
const displayedTags = computed(() => state.tags.map((tag) => tagParts(tag)).filter(Boolean));
let activeScan = null;

function tagParts(tag) {
  const epc = typeof tag?.epc === 'string' ? tag.epc.replace(/\s/g, '').toUpperCase() : '';
  if (!/^[0-9A-F]{24}$/.test(epc)) return null;
  return { epc, code: epc.slice(0, 20), authorization: epc.slice(-4) };
}

function stopReading(message = 'Reading stopped.') {
  state.running = false;
  clearTimeout(state.timer);
  state.timer = null;
  state.status = message;
}

async function prepareReaderDisconnect() {
  stopReading('Disconnecting reader…');
  if (activeScan) await activeScan;
}

async function scan() {
  if (!state.running || state.busy || !state.connectionId) return;
  state.busy = true;
  try {
    const result = await props.request('GET', 'inventory', { connectionId: state.connectionId });
    const tags = Array.isArray(result.data) ? result.data : [];
    state.tags = tags;
    state.hasScanned = true;
    state.scanCount += 1;
    state.status = `Scan ${state.scanCount} · ${new Date().toLocaleTimeString([], { hour12: false })}`;

    if (state.mode === 'written') {
      const targetSuffix = authorization.value;
      for (const tag of tags) {
        if (!state.running) break;
        const record = tagParts(tag);
        if (!record) continue;
        if (record.authorization === targetSuffix || state.writtenSuffixByCode.get(record.code) === targetSuffix) continue;

        try {
          await props.request('POST', 'write', {
            connectionId: state.connectionId,
            epcCode: `${record.code}${targetSuffix}`
          });
          state.writtenSuffixByCode.set(record.code, targetSuffix);
          props.log('SUCCESS', `Authorization ${targetSuffix} written to RFID Code ${record.code}`, '', true);
        } catch (error) {
          // A write may have reached the reader even if its response was lost. Stop to avoid replaying it.
          stopReading(`Reading stopped after a write error: ${error.message}`);
          props.log('CLIENT', `Stopped after write error for RFID Code ${record.code}: ${error.message}`, '', false);
          break;
        }
      }
    }
  } catch (error) {
    state.status = `Scan failed: ${error.message}`;
    props.log('CLIENT', error.message, '', false);
  } finally {
    state.busy = false;
    if (state.running) state.timer = setTimeout(runScan, 800);
  }
}

function runScan() {
  if (!state.running || state.busy || !state.connectionId) return;
  const task = scan();
  activeScan = task;
  task.finally(() => {
    if (activeScan === task) activeScan = null;
  });
}

function startReading() {
  if (!state.connectionId || state.busy || state.running || state.sessionOperationBusy) return;
  state.running = true;
  state.status = state.mode === 'written' ? 'Scanning and writing authorization values…' : 'Scanning in read-only mode…';
  runScan();
}

function clearInventoryTable() {
  state.tags = [];
  state.hasScanned = false;
}

onBeforeUnmount(() => stopReading(''));
watch(() => props.active, (active) => {
  if (!active && state.running) stopReading('Reading stopped because the page was closed or left.');
});
</script>

<template>
  <section class="gate-authorization-page">
    <ReaderSession
      v-model:connection-id="state.connectionId"
      :request="request"
      :operation-busy="state.busy || state.running || state.sessionOperationBusy"
      :automatic-running="state.running"
      :allow-disconnect-while-busy="true"
      :session-storage-key="SESSION_STORAGE_KEY"
      :before-disconnect="prepareReaderDisconnect"
      @update:connection-state="emit('connection-state', $event)"
      @operation-change="state.sessionOperationBusy = $event"
      @log="log"
    />

    <div class="gate-authorization-grid">
      <section class="gate-controls card" aria-labelledby="gateControlsHeading">
        <div class="section-heading"><div><p class="eyebrow">GATE AUTHORIZATION</p><h2 id="gateControlsHeading">Authorization switches</h2></div></div>
        <p class="gate-value"><span>Current EPC suffix</span><strong>{{ authorization }}</strong></p>
        <label v-for="gate in gates" :key="gate.id" class="gate-switch-row">
          <span>{{ gate.label }}</span>
          <span class="gate-switch-state">{{ state.gates[gate.id] ? 'Authorized · 1' : 'Unauthorized · 0' }}</span>
          <input v-model="state.gates[gate.id]" type="checkbox" role="switch" :aria-label="`${gate.label} authorization`" :disabled="state.running && state.busy" />
        </label>
        <p class="panel-note"><span class="note-icon" aria-hidden="true">i</span> The suffix bits follow the switches from bottom to top in the reference image. Development Center only produces <code>0010</code>.</p>
      </section>

      <section class="gate-tags card" aria-labelledby="gateTagsHeading">
        <div class="gate-tags-header">
          <div><p class="eyebrow">RFID INVENTORY</p><h2 id="gateTagsHeading">Scanned tags</h2></div>
          <div class="mode-tabs" role="tablist" aria-label="Tag processing mode">
            <button class="tab" :class="{ active: state.mode === 'read-only' }" type="button" role="tab" :aria-selected="state.mode === 'read-only'" :disabled="state.running" @click="state.mode = 'read-only'">Read Only</button>
            <button class="tab" :class="{ active: state.mode === 'written' }" type="button" role="tab" :aria-selected="state.mode === 'written'" :disabled="state.running" @click="state.mode = 'written'">Written</button>
          </div>
          <div class="gate-scan-actions">
            <span class="gate-count">Count: {{ state.tags.length }}</span>
            <button class="button button-quiet" type="button" :disabled="!state.tags.length" @click="clearInventoryTable">Clear table</button>
            <button class="button button-primary" type="button" :disabled="!state.connectionId || state.sessionOperationBusy || (state.busy && !state.running)" @click="state.running ? stopReading() : startReading()">{{ state.running ? 'End' : 'Start' }}</button>
          </div>
        </div>
        <div class="table-wrap gate-table-wrap">
          <table>
            <thead><tr><th>RFID Code (20-hex)</th><th>Authorization (EPC last 4)</th></tr></thead>
            <tbody>
              <tr v-if="!displayedTags.length" class="empty-row"><td colspan="2">{{ state.hasScanned ? 'No valid 24-hex EPCs returned by this inventory scan.' : 'Start a scan to read tags.' }}</td></tr>
              <tr v-for="(tag, index) in displayedTags" :key="`${tag.epc}:${index}`">
                <td>{{ tag.code }}</td><td>{{ tag.authorization }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="gate-mode-note">{{ state.mode === 'read-only' ? 'Read Only displays inventory and never writes EPC data.' : 'Written mode writes the current four-bit value when a scanned tag does not already have it.' }}</p>
      </section>
    </div>
    <ActivityLog :entries="entries" @clear="clearLog" />
  </section>
</template>
