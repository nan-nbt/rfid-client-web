<script setup>
import { computed, onMounted, ref } from 'vue';
import { translate } from '../composables/use-language.js';

const props = defineProps({
  connectionId: { type: String, default: '' },
  request: { type: Function, required: true },
  operationBusy: { type: Boolean, default: false },
  automaticRunning: { type: Boolean, default: false },
  sessionStorageKey: { type: String, default: '' },
  beforeDisconnect: { type: Function, default: null }
});

const emit = defineEmits(['update:connectionId', 'update:connectionState', 'disconnecting', 'operation-change', 'log']);

const readerIp = ref('');
const readerPort = ref('8888');
const readerPower = ref('20');
const persistPower = ref(false);
const connecting = ref(false);
const disconnecting = ref(false);
const busy = ref(false);
const powerStatus = ref(translate('Connect a reader to change RF power.'));
const displayPowerStatus = computed(() => translate(powerStatus.value));

const connectionState = computed(() => connecting.value ? 'connecting' : props.connectionId ? 'connected' : 'disconnected');
const connectionLabel = computed(() => translate(connecting.value ? 'Connecting…' : props.connectionId ? 'Connected' : 'Disconnected'));
const sessionLabel = computed(() => props.connectionId ? `${translate('Session')} ${props.connectionId}` : translate('App authentication · no active session'));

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
    emit('log', 'INFO', `Connected to ${result?.data?.device_address || `${readerIp.value}:${readerPort.value}`}`);
  } catch (error) {
    emit('update:connectionId', '');
    emit('update:connectionState', 'disconnected');
    emit('log', 'CLIENT', error.message, false);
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
    powerStatus.value = translate('Connect a reader to change RF power.');
    emit('log', 'INFO', 'Reader disconnected.');
  } catch (error) {
    emit('update:connectionState', 'connected');
    emit('log', 'CLIENT', error.message, false);
  } finally {
    disconnecting.value = false;
    busy.value = false;
    emit('operation-change', false);
  }
}

onMounted(restoreSession);

async function applyPower(event) {
  if (!event.currentTarget.reportValidity()) return;
  const power = Number(readerPower.value);
  if (!Number.isInteger(power) || power < 0 || power > 30) {
    emit('log', 'CLIENT', 'RF power must be a whole number from 0 to 30.', false);
    return;
  }

  const save = persistPower.value;
  busy.value = true;
  emit('operation-change', true);
    powerStatus.value = translate('Applying RF power setting…');
  try {
    const result = await props.request('POST', 'power', { connectionId: props.connectionId, power, save });
    powerStatus.value = result?.data?.message || `${translate('Reader power set to')} ${result?.data?.power ?? power}${save ? ` ${translate('and saved')}` : ''}.`;
  } catch (error) {
    powerStatus.value = `${translate('Could not update RF power:')} ${error.message}`;
    emit('log', 'CLIENT', error.message, false);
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
          <h3 id="connectionSettingsHeading">{{ translate('Connection settings') }}</h3>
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
    </div>
    <section class="power-settings" aria-labelledby="powerSettingsHeading">
        <div class="settings-heading">
          <h3 id="powerSettingsHeading">{{ translate('RF power settings') }}</h3>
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
  </section>
</template>
