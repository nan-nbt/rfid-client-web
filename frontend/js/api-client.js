export class ApiClient {
  constructor(basePath, activityLog) {
    this.basePath = basePath;
    this.activityLog = activityLog;
  }

  async request(method, endpoint, params = {}) {
    const url = new URL(this.basePath + endpoint, window.location.origin);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    const started = performance.now();
    let response;
    let body;
    try {
      response = await fetch(url, { method, headers: { Accept: 'application/json' } });
      body = await response.json();
    } catch (error) {
      const ms = Math.round(performance.now() - started);
      this.activityLog.add(method, `${endpoint}: ${error.message || 'Network error'}`, `${ms} ms`, false);
      throw new Error(`Could not reach the client server or RFID API. Check the app server and network. ${error.message || ''}`.trim());
    }
    const ms = Math.round(performance.now() - started);
    const ok = response.ok && body && body.success !== false;
    const message = body?.error?.message || body?.message || response.statusText || 'Request failed';
    this.activityLog.add(`${method} ${endpoint}`, `${response.status} · ${message}`, `${ms} ms`, ok);
    if (response.status === 401) window.location.assign('/auth/login');
    if (!ok) throw new Error(`${response.status}: ${message}`);
    return body;
  }
}
