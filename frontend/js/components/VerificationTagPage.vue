<script setup>
import { computed, onBeforeUnmount, reactive } from 'vue';
import { translate } from '../composables/use-language.js';
import ActivityLog from './ActivityLog.vue';
import { compareEpcs, findBarcodeRecord, findUniqueBarcodeRow, readAndLookupSingleTag } from '../features/verification-tag-state.js';

const props = defineProps({
  connectionId: { type: String, default: '' },
  readerSessionBusy: { type: Boolean, default: false },
  entries: { type: Array, required: true },
  request: { type: Function, required: true },
  log: { type: Function, required: true },
  clearLog: { type: Function, required: true }
});
const emit = defineEmits(['reader-busy']);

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
  barcodeInput: '',
  submittedBarcode: '',
  busy: false,
  barcodeStatus: 'idle',
  barcodeRows: [],
  tagEpc: '',
  storedEpc: '',
  verificationStatus: 'idle',
  message: 'Enter a barcode and verify one tag.'
});

const selectedBarcodeRecord = computed(() => findUniqueBarcodeRow(state.barcodeRows, state.submittedBarcode));
let activeVerification = null;

async function verifyTag() {
  const barcode = state.barcodeInput;
  if (!barcode.trim() || !props.connectionId || state.busy || props.readerSessionBusy) return;

  state.busy = true;
  emit('reader-busy', true);
  state.submittedBarcode = barcode;
  state.barcodeRows = [];
  state.barcodeStatus = 'idle';
  state.tagEpc = '';
  state.storedEpc = '';
  state.verificationStatus = 'idle';
  state.message = 'Reading one tag…';

  const transaction = runVerification(barcode);
  activeVerification = transaction;
  try {
    await transaction;
  } finally {
    if (activeVerification === transaction) activeVerification = null;
    state.busy = false;
    emit('reader-busy', false);
  }
}

async function runVerification(barcode) {
  try {
    const { tag, tagCount, barcodeError, inventoryError } = await readAndLookupSingleTag(props.request, props.connectionId, barcode, {
      onBarcodeLookupStarted: () => {
        state.message = 'Looking up the barcode record…';
        state.barcodeStatus = 'loading';
      },
      onBarcodeLookupCompleted: (queriedRows) => {
        state.barcodeRows = queriedRows.filter((row) => row?.barcode === barcode);
        state.barcodeStatus = state.barcodeRows.length ? 'loaded' : 'empty';
      },
      onBarcodeLookupFailed: () => {
        state.barcodeStatus = 'error';
      },
      onTagRead: (record) => {
        state.tagEpc = record.epc || record.epcs.join(' · ');
        state.message = record.epcs?.length > 1 ? 'More than one tag was detected. Present one tag and try again.' : 'Reading one tag…';
      }
    });
    if (inventoryError) {
      state.verificationStatus = 'unverified';
      state.message = 'Could not read inventory for verification.';
      props.log('CLIENT', 'Inventory request failed.', '', false);
      return;
    }
    if (!tag) {
      state.verificationStatus = 'unverified';
      state.message = tagCount > 1 ? 'More than one tag was detected. Present one tag and try again.' : tagCount === 0 ? 'No tag was detected. Present one tag and try again.' : 'The scanned tag does not have a valid 24-character EPC.';
      props.log('CLIENT', state.message, '', false);
      return;
    }
    if (barcodeError) {
      state.verificationStatus = 'unverified';
      state.message = 'Barcode information lookup failed.';
      props.log('CLIENT', 'Barcode information lookup failed.', '', false);
      return;
    }

    const record = findBarcodeRecord(state.barcodeRows, barcode);
    if (!record) {
      state.verificationStatus = 'unverified';
      state.message = state.barcodeRows.length > 1
        ? 'More than one database record matched this barcode.'
        : state.barcodeRows.length === 1
          ? 'The selected database record does not contain a valid RFID Code and DEM value.'
          : 'No database record matched this barcode.';
      props.log('CLIENT', state.message, '', false);
      return;
    }

    state.storedEpc = record.storedEpc;
    state.verificationStatus = compareEpcs(tag.epc, record.storedEpc) ? 'verified' : 'unverified';
    state.message = state.verificationStatus === 'verified'
      ? 'The scanned EPC matches the barcode record.'
      : 'The scanned EPC does not match the barcode record.';
    props.log(state.verificationStatus === 'verified' ? 'SUCCESS' : 'CLIENT', state.verificationStatus === 'verified' ? 'Tag verified successfully.' : 'Tag verification failed.', '', state.verificationStatus === 'verified');
  } catch (error) {
    state.verificationStatus = 'unverified';
    state.barcodeStatus = 'error';
    state.message = 'Verification could not be completed.';
    props.log('CLIENT', 'Verification request failed.', '', false);
  }
}

async function prepareReaderDisconnect() {
  if (activeVerification) await activeVerification;
}

defineExpose({ prepareReaderDisconnect });
onBeforeUnmount(() => emit('reader-busy', false));
</script>

<template>
  <section class="verification-tag-page" :aria-label="translate('Verification Tag')">
    <section class="workspace card verification-scan-card" aria-labelledby="verificationInputHeading">
      <div class="workspace-header">
        <p class="eyebrow" id="verificationInputHeading">{{ translate('VERIFICATION TAG') }}</p>
      </div>
      <div class="verification-card-content">
        <section class="verification-barcode-query" aria-labelledby="verificationQueryHeading">
          <div class="verification-section-heading">
            <h2 id="verificationQueryHeading">{{ translate('Barcode query') }}</h2>
            <p class="gate-card-description">{{ translate('Enter or scan a barcode, then verify it against one RFID tag.') }}</p>
            <p v-if="!connectionId" class="gate-card-description" role="status">{{ translate('Connect a reader to verify a tag.') }}</p>
          </div>
          <form class="verification-input-row" @submit.prevent="verifyTag">
            <label class="field verification-barcode-field" for="verificationBarcode">
              <span>{{ translate('Barcode') }}</span>
              <input id="verificationBarcode" v-model="state.barcodeInput" type="text" maxlength="256" autocomplete="off" :placeholder="translate('Scan or enter barcode')" :disabled="state.busy" required />
            </label>
            <button class="button button-primary" type="submit" :disabled="!connectionId || !state.barcodeInput.trim() || state.busy || readerSessionBusy">
              <span v-if="state.busy" class="connection-loading-spinner" aria-hidden="true"></span>
              {{ translate('Verify tag') }}
            </button>
          </form>
        </section>

        <section class="verification-comparison-grid" :aria-label="translate('EPC comparison')">
          <article class="verification-epc-card">
            <div class="verification-epc-heading">
              <span class="verification-epc-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3"/><path d="M7 9h10M7 12h10M7 15h7"/></svg></span>
              <div><p class="eyebrow">{{ translate('TAG') }}</p><h2>{{ translate('Original EPC') }}</h2></div>
            </div>
            <code class="verification-epc-value">{{ state.tagEpc || '—' }}</code>
          </article>
          <div class="verification-link" aria-hidden="true"><span></span><svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg><span></span></div>
          <article class="verification-epc-card">
            <div class="verification-epc-heading">
              <span class="verification-epc-icon database" aria-hidden="true"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/></svg></span>
              <div><p class="eyebrow">{{ translate('DATABASE') }}</p><h2>{{ translate('Stored EPC') }}</h2></div>
            </div>
            <code class="verification-epc-value">{{ state.storedEpc || '—' }}</code>
          </article>
        </section>

        <section class="verification-result-card" :class="state.verificationStatus" role="status" aria-live="polite">
          <span class="verification-result-icon" aria-hidden="true">
            <svg v-if="state.verificationStatus === 'verified'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>
            <svg v-else-if="state.verificationStatus === 'unverified'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></svg>
            <svg v-else viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/></svg>
          </span>
          <div><strong>{{ translate(state.verificationStatus === 'verified' ? 'Verified' : state.verificationStatus === 'unverified' ? 'Unverified' : 'Awaiting verification') }}</strong><p>{{ translate(state.message) }}</p></div>
        </section>

        <section class="verification-barcode-section" aria-labelledby="verificationBarcodeInfoHeading">
          <div class="verification-barcode-heading">
            <div class="verification-table-heading">
              <h2 id="verificationBarcodeInfoHeading">{{ translate('Barcode information') }}</h2>
              <p class="gate-card-description">{{ translate('Shows Oracle records for the barcode entered above; verification compares the composed RFID Code and DEM EPC.') }}</p>
            <p class="gate-card-description">{{ translate('This lookup runs before inventory; the EPC comparison is not searched back into the database.') }}</p>
            </div>
            <span class="gate-barcode-count">{{ state.barcodeRows.length }} {{ translate(state.barcodeRows.length === 1 ? 'record' : 'records') }}</span>
          </div>
          <div class="table-wrap gate-barcode-table-wrap" :class="{ 'has-rows': state.barcodeStatus === 'loaded' && state.barcodeRows.length }">
            <table>
              <thead><tr><th v-for="column in barcodeColumns" :key="column.key">{{ translate(column.label) }}</th></tr></thead>
              <tbody>
                <tr v-for="(row, index) in state.barcodeRows" :key="`${row.barcode}-${index}`" :class="{ 'verification-selected-row': selectedBarcodeRecord?.barcode === row.barcode }">
                  <td v-for="column in barcodeColumns" :key="column.key">{{ row[column.key] ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="state.barcodeStatus !== 'loaded' || !state.barcodeRows.length" class="gate-barcode-empty-state" :class="{ error: state.barcodeStatus === 'error' }" role="status" aria-live="polite">
              <span v-if="state.barcodeStatus === 'loading'" class="gate-barcode-loading-indicator"><span class="gate-barcode-loading-spinner" aria-hidden="true"></span>{{ translate('Loading barcode information…') }}</span>
              <template v-else>{{ translate(state.barcodeStatus === 'error' ? 'Barcode information lookup failed.' : state.barcodeStatus === 'empty' ? 'No barcode information available.' : 'Enter a barcode and verify one tag.') }}</template>
            </div>
          </div>
          <p class="panel-note verification-note"><span class="note-icon" aria-hidden="true">i</span>{{ translate('Each verification makes one inventory request and accepts exactly one tag. Continuous scanning and multiple tags are not supported.') }}</p>
        </section>
      </div>
    </section>

    <ActivityLog :entries="entries" @clear="clearLog" />
  </section>
</template>
