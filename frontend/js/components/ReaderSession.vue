<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  connectionId: { type: String, default: '' },
  request: { type: Function, required: true },
  operationBusy: { type: Boolean, default: false },
  automaticRunning: { type: Boolean, default: false }
});

const emit = defineEmits(['update:connectionId', 'update:connectionState', 'disconnecting', 'operation-change', 'log']);

const readerIp = ref('');
const readerPort = ref('8888');
const readerPower = ref('20');
const persistPower = ref(false);
const connecting = ref(false);
const busy = ref(false);
const powerStatus = ref('Connect a reader to change RF power.');

const connectionState = computed(() => connecting.value ? 'connecting' : props.connectionId ? 'connected' : 'disconnected');
const connectionLabel = computed(() => connecting.value ? 'Connecting…' : props.connectionId ? 'Connected' : 'Disconnected');
const sessionLabel = computed(() => props.connectionId ? `Session ${props.connectionId}` : 'App authentication · no active session');

async function connectReader(event) {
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
  emit('disconnecting');
  busy.value = true;
  emit('operation-change', true);
  try {
    await props.request('GET', 'disconnect', { connectionId: props.connectionId });
    emit('update:connectionId', '');
    powerStatus.value = 'Connect a reader to change RF power.';
    emit('log', 'INFO', 'Reader disconnected.');
  } catch (error) {
    emit('log', 'CLIENT', error.message, false);
  } finally {
    busy.value = false;
    emit('operation-change', false);
  }
}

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
  powerStatus.value = 'Applying RF power setting…';
  try {
    const result = await props.request('POST', 'power', { connectionId: props.connectionId, power, save });
    powerStatus.value = result?.data?.message || `Reader power set to ${result?.data?.power ?? power}${save ? ' and saved' : ''}.`;
  } catch (error) {
    powerStatus.value = `Could not update RF power: ${error.message}`;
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
      <div><p class="eyebrow" id="connectionHeading">READER SESSION</p></div>
      <span class="session-id">{{ sessionLabel }}</span>
    </div>
    <div class="reader-settings-grid">
      <section class="connection-settings" aria-labelledby="connectionSettingsHeading">
        <div class="settings-heading">
          <h3 id="connectionSettingsHeading">Connection settings</h3>
          <p>Connect using the reader IP address and port.</p>
        </div>
        <form class="connection-grid" @submit.prevent="connectReader">
          <label class="field">
            <span>Reader IP</span>
            <input v-model="readerIp" type="text" placeholder="192.0.2.10" required :disabled="Boolean(connectionId) || connecting" />
          </label>
          <label class="field port-field">
            <span>Port</span>
            <input v-model="readerPort" type="number" min="1" max="65535" required :disabled="Boolean(connectionId) || connecting" />
          </label>
          <div class="connection-actions">
            <button class="button button-primary" type="submit" :disabled="Boolean(connectionId) || connecting">{{ connecting ? 'Connecting…' : 'Connect reader' }}</button>
            <button class="button button-secondary" type="button" :disabled="!connectionId || connecting || busy || operationBusy" @click="disconnectReader">Disconnect</button>
          </div>
        </form>
        <p class="settings-note"><span class="note-icon" aria-hidden="true">i</span><span>Sign-in is managed by Keycloak. RFID API calls use the app's service account.</span></p>
      </section>
      <div class="settings-divider" role="presentation"></div>
      <section class="power-settings" aria-labelledby="powerHeading">
        <div class="settings-heading">
          <h3 id="powerHeading">RF power settings</h3>
          <p>Set reader RF power from 0 to 30.</p>
        </div>
        <form class="power-grid" @submit.prevent="applyPower">
          <label class="field power-level-field">
            <span>Power level</span>
            <input v-model="readerPower" type="number" min="0" max="30" step="1" required :disabled="!connectionId || busy || operationBusy || automaticRunning" />
          </label>
          <label class="power-persist-field">
            <input v-model="persistPower" type="checkbox" :disabled="!connectionId || busy || operationBusy || automaticRunning" />
            <span>Persist setting on reader</span>
          </label>
          <button class="button button-primary" type="submit" :disabled="!connectionId || busy || operationBusy || automaticRunning">Apply power</button>
        </form>
        <p class="settings-note" aria-live="polite"><span class="note-icon" aria-hidden="true">i</span><span>{{ powerStatus }}</span></p>
      </section>
    </div>
    <span class="sr-only" role="status">{{ connectionLabel }}</span>
  </section>
</template>
