import { ref } from 'vue';

const MAX_ACTIVITY_ENTRIES = 150;

export function useApiClient() {
  const entries = ref([]);

  function log(kind, detail, duration = '', success = null) {
    entries.value.unshift({
      id: `${Date.now()}-${Math.random()}`,
      time: new Date().toLocaleTimeString([], { hour12: false }),
      kind,
      detail,
      duration,
      success
    });
    entries.value.length = Math.min(entries.value.length, MAX_ACTIVITY_ENTRIES);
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
      log(`${method} ${endpoint}`, `${endpoint}: ${error.message || 'Network error'}`, duration, false);
      throw new Error(`Could not reach the client server or RFID API. Check the app server and network. ${error.message || ''}`.trim());
    }

    const duration = `${Math.round(performance.now() - startedAt)} ms`;
    const succeeded = response.ok && payload && payload.success !== false;
    const message = payload?.error?.message || payload?.message || response.statusText || 'Request failed';
    log(`${method} ${endpoint}`, `${response.status} · ${message}`, duration, succeeded);

    if (response.status === 401) window.location.assign(`${import.meta.env.BASE_URL}auth/login`);
    if (!succeeded) throw new Error(`${response.status}: ${message}`);
    return payload;
  }

  return { entries, log, clearLog, request };
}
