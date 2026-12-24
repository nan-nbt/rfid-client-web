<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { translate } from '../composables/use-language.js';

const props = defineProps({
  connectionId: { type: String, default: '' },
  request: { type: Function, required: true },
  operationBusy: { type: Boolean, default: false },
  automaticRunning: { type: Boolean, default: false },
  sessionStorageKey: { type: String, default: '' },
  beforeDisconnect: { type: Function, default: null }
});

const emit = defineEmits(['update:connectionId', 'update:connectionState', 'disconnecting', 'operation-change', 'activity']);

const READER_SETTLE_MS = 2000;
const readerIp = ref('');
const readerPort = ref('8888');
const readerPower = ref('0');
const persistPower = ref(false);
const enabledAntennas = ref([]);
const antennaChoices = Array.from({ length: 16 }, (_, index) => index + 1);
const persistAntennas = ref(false);
const connecting = ref(false);
const disconnecting = ref(false);
const busy = ref(false);
const powerStatus = ref(translate('Connect a reader to change RF power.'));
const powerLoadBusy = ref(false);
const lastPowerConnectionId = ref('');
const displayPowerStatus = computed(() => translate(powerStatus.value));
const antennaStatus = ref(translate('Connect a reader to change antenna settings.'));
const antennaLoadBusy = ref(false);
let lastAntennaConnectionId = '';
let settingsLoadInProgress = false;
const displayAntennaStatus = computed(() => translate(antennaStatus.value));

const connectionState = computed(() => connecting.value ? 'connecting' : props.connectionId ? 'connected' : 'disconnected');
const connectionLabel = computed(() => translate(connecting.value ? 'Connecting…' : props.connectionId ? 'Connected' : 'Disconnected'));
const sessionLabel = computed(() => props.connectionId ? `${translate('Session')} ${props.connectionId}` : translate('App authentication · no active session'));

async function loadReaderSettings() {
  if (!props.connectionId || settingsLoadInProgress || busy.value || props.operationBusy || props.automaticRunning) return;
  settingsLoadInProgress = true;
  busy.value = true;
  emit('operation-change', true);
  const connectionId = props.connectionId;
  try {
    await new Promise((resolve) => setTimeout(resolve, READER_SETTLE_MS));
    if (props.connectionId !== connectionId) return;
    await loadPower();
    await loadAntennas();
  } finally {
    settingsLoadInProgress = false;
    busy.value = false;
    emit('operation-change', false);
  }
}

async function loadPower() {
  const connectionId = props.connectionId;
  if (!connectionId || powerLoadBusy.value || lastPowerConnectionId.value === connectionId) return;
  powerLoadBusy.value = true;
  lastPowerConnectionId.value = connectionId;
  try {
    const result = await props.request('GET', 'power', { connectionId });
    const power = result?.data?.power;
    if (!Number.isInteger(power) || power < 0 || power > 30) throw new Error('The API response did not include a supported data.power value.');
    readerPower.value = String(power);
    powerStatus.value = result?.data?.message || `${translate('Current reader power is')} ${power}.`;
  } catch (error) {
    if (lastPowerConnectionId.value === connectionId) lastPowerConnectionId.value = '';
    powerStatus.value = `${translate('Could not read RF power:')} ${error.message}`;
    emit('activity', { kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    powerLoadBusy.value = false;
  }
}

async function loadAntennas() {
  const connectionId = props.connectionId;
  if (!connectionId || antennaLoadBusy.value || lastAntennaConnectionId === connectionId) return;
  antennaLoadBusy.value = true;
  lastAntennaConnectionId = connectionId;
  try {
    const result = await props.request('GET', 'antenna', { connectionId: props.connectionId });
    const antennas = result?.data?.antennas;
    if (!Array.isArray(antennas)) throw new Error('The API response did not include data.antennas.');
    enabledAntennas.value = antennas.filter((antenna) => Number.isInteger(antenna) && antenna >= 1 && antenna <= 16);
    antennaStatus.value = translate('Current antenna selection loaded.');
  } catch (error) {
    if (lastAntennaConnectionId === connectionId) lastAntennaConnectionId = '';
    antennaStatus.value = `${translate('Could not read antenna settings:')} ${error.message}`;
    emit('activity', { kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    antennaLoadBusy.value = false;
  }
}

function persistSession(connectionId) {
  if (!props.sessionStorageKey) return;
  try {
    if (connectionId) {
      sessionStorage.setItem(props.sessionStorageKey, JSON.stringify({
        connectionId,
        ip: readerIp.value,
        port: readerPort.value
      }));
    } else {
      sessionStorage.removeItem(props.sessionStorageKey);
    }
  } catch {
    // The live connection remains usable when browser storage is unavailable.
  }
}

function restoreSession() {
  if (!props.sessionStorageKey) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem(props.sessionStorageKey) || 'null');
    if (typeof saved?.connectionId !== 'string' || !saved.connectionId) return;
    readerIp.value = typeof saved.ip === 'string' ? saved.ip : '';
    readerPort.value = typeof saved.port === 'string' ? saved.port : '8888';
    emit('update:connectionId', saved.connectionId);
    emit('update:connectionState', 'connected');
  } catch {
    // Start with a blank connection form if browser storage is unavailable.
  }
}

async function connectReader(event) {
  if (connecting.value || busy.value || props.connectionId || props.operationBusy) return;
  if (!event.currentTarget.reportValidity()) return;
  connecting.value = true;
  emit('update:connectionState', 'connecting');

  try {
    const result = await props.request('GET', 'connect', {
      ip: readerIp.value.trim(),
      port: readerPort.value
    });
    const connectionId = result?.data?.connection_id || '';
    if (!connectionId) throw new Error('The API response did not include data.connection_id.');
    emit('update:connectionId', connectionId);
    persistSession(connectionId);
    emit('update:connectionState', 'connected');
    emit('activity', { kind: 'INFO', detail: `Connected to ${result?.data?.device_address || `${readerIp.value}:${readerPort.value}`}` });
  } catch (error) {
    emit('update:connectionId', '');
    emit('update:connectionState', 'disconnected');
    emit('activity', { kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    connecting.value = false;
  }
}

async function disconnectReader() {
  if (!props.connectionId || connecting.value || busy.value) return;
  disconnecting.value = true;
  emit('update:connectionState', 'disconnecting');
  emit('disconnecting');
  busy.value = true;
  emit('operation-change', true);
  try {
    if (props.beforeDisconnect) await props.beforeDisconnect();
    await props.request('GET', 'disconnect', { connectionId: props.connectionId });
    emit('update:connectionId', '');
    emit('update:connectionState', 'disconnected');
    persistSession('');
    lastPowerConnectionId.value = '';
    lastAntennaConnectionId = '';
    readerPower.value = '0';
    powerStatus.value = translate('Connect a reader to change RF power.');
    antennaStatus.value = translate('Connect a reader to change antenna settings.');
    enabledAntennas.value = [];
    emit('activity', { kind: 'INFO', detail: 'Reader disconnected.' });
  } catch (error) {
    emit('update:connectionState', 'connected');
    emit('activity', { kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    disconnecting.value = false;
    busy.value = false;
    emit('operation-change', false);
  }
}

onMounted(() => {
  restoreSession();
  if (props.connectionId) loadReaderSettings();
});
watch(() => props.connectionId, (connectionId) => {
  if (connectionId) loadReaderSettings();
});

async function applyAntennas() {
  if (!props.connectionId) return;
  busy.value = true;
  emit('operation-change', true);
  antennaStatus.value = translate('Applying antenna settings…');
  try {
    const save = persistAntennas.value;
    const result = await props.request('POST', 'antenna', {
      connectionId: props.connectionId,
      antennas: enabledAntennas.value.slice().sort((left, right) => left - right),
      save
    });
    const antennas = result?.data?.antennas;
    if (!Array.isArray(antennas)) throw new Error('The API response did not include data.antennas.');
    enabledAntennas.value = antennas.filter((antenna) => Number.isInteger(antenna) && antenna >= 1 && antenna <= 16);
    antennaStatus.value = result?.data?.message || translate('Antenna settings applied.');
  } catch (error) {
    antennaStatus.value = `${translate('Could not update antenna settings:')} ${error.message}`;
    emit('activity', { kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    busy.value = false;
    emit('operation-change', false);
  }
}

async function applyPower(event) {
  if (!event.currentTarget.reportValidity()) return;
  const power = Number(readerPower.value);
  if (!Number.isInteger(power) || power < 0 || power > 30) {
    emit('activity', { kind: 'CLIENT', detail: 'RF power must be a whole number from 0 to 30.', success: false });
    return;
  }

  const save = persistPower.value;
  busy.value = true;
  emit('operation-change', true);
    powerStatus.value = translate('Applying RF power setting…');
  try {
    const result = await props.request('POST', 'power', { connectionId: props.connectionId, power, save });
    const appliedPower = result?.data?.power ?? power;
    readerPower.value = String(appliedPower);
    lastPowerConnectionId.value = props.connectionId;
    powerStatus.value = result?.data?.message || `${translate('Reader power set to')} ${appliedPower}${save ? ` ${translate('and saved')}` : ''}.`;
  } catch (error) {
    powerStatus.value = `${translate('Could not update RF power:')} ${error.message}`;
    emit('activity', { kind: 'CLIENT', detail: error.message, success: false });
  } finally {
    busy.value = false;
    emit('operation-change', false);
  }
}
</script>

<template>
    <section class="connection-card card" aria-labelledby="connectionHeading">
    <div class="section-heading">
      <div><p class="eyebrow" id="connectionHeading">{{ translate('READER SESSION') }}</p></div>
      <span class="session-id">{{ sessionLabel }}</span>
    </div>
    <section class="connection-settings" aria-labelledby="connectionSettingsHeading">
        <div class="settings-heading">
          <h3 id="connectionSettingsHeading">{{ translate('Connection') }}</h3>
          <p>{{ translate('Connect using the reader IP address and port.') }}</p>
        </div>
        <form class="connection-grid" @submit.prevent="connectReader">
          <label class="field">
            <span>{{ translate('Reader IP') }}</span>
            <input v-model="readerIp" type="text" placeholder="192.0.2.10" required :disabled="Boolean(connectionId) || connecting" />
          </label>
          <label class="field port-field">
            <span>{{ translate('Port') }}</span>
            <input v-model="readerPort" type="number" min="1" max="65535" required :disabled="Boolean(connectionId) || connecting" />
          </label>
          <div class="connection-actions">
            <button
              class="button button-primary"
              :type="connectionId ? 'button' : 'submit'"
              :disabled="connecting || disconnecting || busy || operationBusy || automaticRunning"
              :aria-busy="String(connecting || disconnecting)"
              @click="connectionId && disconnectReader()"
            >
              <span v-if="connecting || disconnecting" class="connection-loading-spinner" aria-hidden="true"></span>
              <span>{{ translate(connecting ? 'Connecting…' : disconnecting ? 'Disconnecting...' : connectionId ? 'Disconnect' : 'Connect') }}</span>
            </button>
          </div>
        </form>
        <p class="settings-note"><span class="note-icon" aria-hidden="true">i</span><span>{{ translate("Sign-in is managed by Keycloak. RFID API calls use the app's service account.") }}</span></p>
      </section>
    <span class="sr-only" role="status">{{ connectionLabel }}</span>
  </section>

  <section class="connection-card card reader-tuning-card" aria-labelledby="powerHeading">
    <div class="section-heading">
      <p class="eyebrow" id="powerHeading">{{ translate('READER TUNNING') }}</p>
      <span v-if="settingsLoadInProgress" class="reader-settings-loading" role="status"><span class="connection-loading-spinner" aria-hidden="true"></span>{{ translate('Reading reader settings…') }}</span>
    </div>
    <section class="power-settings" aria-labelledby="powerSettingsHeading">
        <div class="settings-heading">
          <h3 id="powerSettingsHeading">{{ translate('RF power') }}</h3>
          <p>{{ translate('Set reader RF power from 0 to 30.') }}</p>
        </div>
        <form class="power-grid" @submit.prevent="applyPower">
          <label class="field power-level-field">
            <span>{{ translate('Power level') }}</span>
            <input v-model="readerPower" type="number" min="0" max="30" step="1" required :disabled="!connectionId || busy || operationBusy || automaticRunning" />
          </label>
          <label class="power-persist-field">
            <input v-model="persistPower" type="checkbox" :disabled="!connectionId || busy || operationBusy || automaticRunning" />
            <span>{{ translate('Persist setting on reader') }}</span>
          </label>
          <button class="button button-primary" type="submit" :disabled="!connectionId || busy || operationBusy || automaticRunning">{{ translate('Apply') }}</button>
        </form>
        <p class="settings-note" aria-live="polite"><span class="note-icon" aria-hidden="true">i</span><span>{{ displayPowerStatus }}</span></p>
    </section>
    <section class="antenna-settings" aria-labelledby="antennaSettingsHeading">
      <div class="settings-heading">
        <h3 id="antennaSettingsHeading">{{ translate('Antenna') }}</h3>
        <p>{{ translate('Select the reader antennas to use.') }}</p>
      </div>
      <form class="antenna-grid" @submit.prevent="applyAntennas">
        <fieldset class="antenna-options" :disabled="!connectionId || busy || operationBusy || automaticRunning">
          <legend>{{ translate('Enabled antennas') }}</legend>
          <label v-for="antenna in antennaChoices" :key="antenna" class="antenna-option">
            <input v-model="enabledAntennas" type="checkbox" :value="antenna" />
            <span>{{ antenna }}</span>
          </label>
        </fieldset>
        <label class="power-persist-field antenna-persist-field">
          <input v-model="persistAntennas" type="checkbox" :disabled="!connectionId || busy || operationBusy || automaticRunning" />
          <span>{{ translate('Persist setting on reader') }}</span>
        </label>
        <button class="button button-primary" type="submit" :disabled="!connectionId || busy || operationBusy || automaticRunning">{{ translate('Apply') }}</button>
      </form>
      <p class="settings-note" aria-live="polite"><span class="note-icon" aria-hidden="true">i</span><span>{{ displayAntennaStatus }}</span></p>
    </section>
  </section>
</template>
