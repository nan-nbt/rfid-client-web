export class RfidApiClient {
  static operations = new Map([
    ['connect', 'GET'], ['disconnect', 'GET'], ['power', 'POST'], ['inventory', 'GET'],
    ['write', 'POST'], ['mask', 'POST'], ['unmask', 'POST'], ['designate', 'POST']
  ]);

  constructor(config, tokenProvider, fetchImpl = fetch) {
    this.config = config;
    this.tokenProvider = tokenProvider;
    this.fetch = fetchImpl;
  }

  expectedMethod(operation) { return RfidApiClient.operations.get(operation); }

  async request(operation, search) {
    const token = await this.tokenProvider.getToken();
    const url = new URL(`${this.config.apiBase}/api/uhf/${operation}`);
    url.search = search;
    const response = await this.fetch(url, {
      method: this.expectedMethod(operation),
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
    });
    const raw = await response.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch {
      payload = { success: false, status_code: response.status, message: 'Invalid API response', error: { message: raw.slice(0, 500) || 'The RFID API returned a non-JSON response.' } };
    }
    return { status: response.status, payload };
  }
}
