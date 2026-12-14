import { describeRequestError, requestWithFreshConnection } from './fresh-http-request.mjs';

export class RfidApiClient {
  static operations = new Map([
    ['connect', ['GET']], ['disconnect', ['GET']], ['power', ['GET', 'POST']], ['antenna', ['GET', 'POST']], ['inventory', ['GET']],
    ['write', ['POST']], ['mask', ['POST']], ['unmask', ['POST']], ['designate', ['POST']]
  ]);

  constructor(config, tokenProvider, fetchImpl = fetch, freshFetchImpl = requestWithFreshConnection) {
    this.config = config;
    this.tokenProvider = tokenProvider;
    this.fetch = fetchImpl;
    this.freshFetch = freshFetchImpl;
  }

  expectedMethods(operation) { return RfidApiClient.operations.get(operation); }

  async request(operation, search, method = this.expectedMethods(operation)?.[0]) {
    if (!this.expectedMethods(operation)?.includes(method)) throw new Error(`Unsupported method ${method} for ${operation}.`);
    const token = await this.tokenProvider.getToken();
    const url = new URL(`${this.config.apiBase}/api/uhf/${operation}`);
    url.search = search;
    const requestOptions = {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
    };
    let response;
    try {
      // Connecting establishes a remote reader session, so use a new socket
      // instead of risking reuse of a stale keep-alive connection.
      const send = operation === 'connect' ? this.freshFetch : this.fetch;
      response = await send(url, requestOptions);
    } catch (error) {
      throw new Error(`RFID API ${operation} request failed: ${describeRequestError(error)}`, { cause: error });
    }
    const raw = await response.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch {
      payload = { success: false, status_code: response.status, message: 'Invalid API response', error: { message: raw.slice(0, 500) || 'The RFID API returned a non-JSON response.' } };
    }
    return { status: response.status, payload };
  }
}
