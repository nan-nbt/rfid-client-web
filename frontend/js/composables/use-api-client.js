import { ref } from 'vue';
import { createActivityEntry, appendActivityEntry } from '../features/activity-log.js';
import { createRfidResponseError } from '../features/rfid-write-failure.js';

export function isSuccessfulResponse(response, payload) {
  return Boolean(response.ok && payload && payload.success !== false);
}

export function useApiClient() {
  const entries = ref([]);

  function record(entry) {
    entries.value = appendActivityEntry(entries.value, createActivityEntry(entry));
  }

  function clearLog() {
    entries.value = [];
  }

  async function request(method, endpoint, params = {}) {
    const apiPath = endpoint === 'barcode-information' ? 'api/barcode-information' : `api/uhf/${endpoint}`;
    const url = new URL(`${import.meta.env.BASE_URL}${apiPath}`, window.location.origin);
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }

    const startedAt = performance.now();
    let response;
    let payload;

    try {
      response = await fetch(url, {
        method,
        headers: { Accept: 'application/json' }
      });
      payload = await response.json();
    } catch (error) {
      const duration = `${Math.round(performance.now() - startedAt)} ms`;
      record({ kind: `${method} ${endpoint}`, detail: `${endpoint}: ${error.message || 'Network error'}`, duration, success: false });
      throw new Error(`Could not reach the client server or RFID API. Check the app server and network. ${error.message || ''}`.trim());
    }

    const duration = `${Math.round(performance.now() - startedAt)} ms`;
    const succeeded = isSuccessfulResponse(response, payload);
    const message = payload?.error?.message || payload?.message || response.statusText || 'Request failed';
    record({ kind: `${method} ${endpoint}`, detail: `${response.status} · ${message}`, duration, success: succeeded });

    if (response.status === 401) window.location.assign(`${import.meta.env.BASE_URL}auth/login`);
    if (!succeeded) throw createRfidResponseError(response, payload, message);
    return payload;
  }

  return { entries, record, clearLog, request };
}
